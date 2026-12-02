package com.gomezsystems.minierp.controller;

import com.gomezsystems.minierp.model.Producto;
import com.gomezsystems.minierp.repository.ProductoRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

@RestController
@RequestMapping("/api/productos")
@CrossOrigin(origins = "*")
public class ProductoController {

    @Autowired
    private ProductoRepository productoRepository;
    @Autowired
    private com.gomezsystems.minierp.repository.InsumoRepository insumoRepository;

    @GetMapping
    public List<Producto> listarTodos() {
        return productoRepository.findAll().stream()
                .filter(this::esProductoCatalogoValido)
                .map(this::aplicarStockPackaging)
                .toList();
    }

    @GetMapping("/sucursal/{nombreSucursal}")
    public List<Producto> listarPorSucursal(@PathVariable String nombreSucursal) {
        List<Producto> lista = productoRepository.findBySucursal(nombreSucursal);
        if (lista.isEmpty()) {
            lista = productoRepository.findAll();
        }
        return lista.stream()
                .filter(this::esProductoCatalogoValido)
                .map(this::aplicarStockPackaging)
                .toList();
    }

    /**
     * Identifica si un producto pertenece a la línea de Elíxires / Batidos de 500 mls
     * cuyo stock físico está estrictamente determinado por los vasos y packaging disponibles.
     */
    public static boolean esProducto500(Producto p) {
        if (p == null) return false;
        String cat = p.getCategoria() != null ? p.getCategoria().trim().toLowerCase() : "";
        String nom = p.getNombre() != null ? p.getNombre().trim().toLowerCase() : "";

        // Si es Pack, Pulpa, Shot o Arma tu Batido, NO es batido 500
        if (cat.contains("pack") || cat.contains("pulpa") || nom.contains("pulpa")) return false;
        if (cat.contains("shot") || nom.contains("shot") || nom.contains("caldo")) return false;
        if (cat.contains("arma") || cat.contains("personalizado") || cat.contains("porcion") || nom.contains("batido armado") || nom.contains("batido personalizado")) return false;

        // Categoría 500 mls o Elíxires
        return cat.contains("500") || cat.contains("elixir") || cat.contains("elíxir") || cat.contains("batido") || cat.isEmpty();
    }

    /**
     * Calcula en tiempo real el stock disponible para un producto de 500 mls / Elíxir,
     * basado en los suministros e insumos almacenados en la bodega "SUMINISTROS FÍSICOS: VASOS Y PACKAGING (500 MLS)".
     */
    public int calcularStockElixir500(Producto producto) {
        if (producto == null) return 0;
        try {
            String sucursal = producto.getSucursal();
            List<com.gomezsystems.minierp.model.Insumo> insumos = (sucursal != null && !sucursal.trim().isEmpty())
                    ? insumoRepository.findBySucursal(sucursal)
                    : insumoRepository.findAll();
            if (insumos == null || insumos.isEmpty()) {
                insumos = insumoRepository.findAll();
            }

            // Filtrar insumos pertenecientes a la bodega unificada de Vasos / Packaging (500 mls) & Exóticos
            List<com.gomezsystems.minierp.model.Insumo> insBodega = insumos.stream().filter(i -> {
                String c = i.getCategoria() != null ? i.getCategoria().toLowerCase() : "";
                String s = i.getSubcategoria() != null ? i.getSubcategoria().toLowerCase() : "";
                String n = i.getNombre() != null ? i.getNombre().toLowerCase() : "";
                return c.contains("vaso") || c.contains("packaging") || s.contains("packaging")
                        || c.contains("exot") || s.contains("exot") || n.contains("exot");
            }).toList();

            if (insBodega.isEmpty()) {
                insBodega = insumos;
            }
            if (insBodega.isEmpty()) {
                return (producto.getStock() != null && producto.getStock() > 0) ? producto.getStock() : 0;
            }

            // 1. Si el producto tiene receta pre-configurada (recetaDetalle)
            if (producto.getRecetaDetalle() != null && !producto.getRecetaDetalle().trim().isEmpty()) {
                String[] lineas = producto.getRecetaDetalle().split("\n");
                int minDisponibles = Integer.MAX_VALUE;
                boolean encontroIngredientes = false;

                for (String linea : lineas) {
                    String[] partes = linea.split(":");
                    if (partes.length < 2) continue;
                    String nomIng = normalizar(partes[0]);
                    double cantReq = 1.0;
                    try {
                        String clean = partes[1].replaceAll("[^0-9.]", "").trim();
                        if (!clean.isEmpty()) cantReq = Double.parseDouble(clean);
                    } catch (Exception ignored) {}
                    if (cantReq <= 0) cantReq = 1.0;

                    // Buscar insumo correspondiente en la bodega (priorizando ID exacto si existe)
                    com.gomezsystems.minierp.model.Insumo match = null;
                    if (partes.length >= 3 && !partes[2].trim().isEmpty()) {
                        try {
                            Long idIns = Long.valueOf(partes[2].trim());
                            for (com.gomezsystems.minierp.model.Insumo ins : insBodega) {
                                if (idIns.equals(ins.getIdInsumo())) {
                                    match = ins;
                                    break;
                                }
                            }
                        } catch (Exception ignored) {}
                    }
                    if (match == null) {
                        for (com.gomezsystems.minierp.model.Insumo ins : insBodega) {
                            String nomIns = normalizar(ins.getNombre());
                            if (nomIns.equals(nomIng) || nomIns.contains(nomIng) || nomIng.contains(nomIns)) {
                                match = ins;
                                break;
                            }
                        }
                    }

                    if (match != null) {
                        encontroIngredientes = true;
                        double stockReal = match.getUnidadActual() != null ? Math.max(0.0, match.getUnidadActual()) : 0.0;
                        int disp = 0;
                        if (stockReal <= 50.0) {
                            disp = (int) Math.floor(stockReal);
                        } else {
                            disp = (int) Math.floor(stockReal / cantReq);
                        }
                        if (disp < minDisponibles) {
                            minDisponibles = disp;
                        }
                    }
                }

                if (encontroIngredientes && minDisponibles != Integer.MAX_VALUE) {
                    return Math.max(0, minDisponibles);
                }
            }

            // 2. Si tiene stock explícito configurado en BD mayor a 0, respetarlo
            if (producto.getStock() != null && producto.getStock() > 0) {
                return producto.getStock();
            }

            // 3. Si la bodega tiene stock en sus insumos, asignar disponibilidad viva
            boolean bodegaTieneStock = insBodega.stream().anyMatch(i -> i.getUnidadActual() != null && i.getUnidadActual() > 0);
            if (bodegaTieneStock) {
                return 15;
            }

            return 0;
        } catch (Exception e) {
            return (producto.getStock() != null) ? producto.getStock() : 0;
        }
    }

    private Producto aplicarStockPackaging(Producto p) {
        if (p == null) return null;
        if (esProducto500(p)) {
            int stockPkg = calcularStockElixir500(p);
            p.setStock(stockPkg);
        }
        return p;
    }

    /**
     * Regla: Los batidos que los usuarios arman pertenecen exclusivamente a Tesorería
     * (órdenes y tickets de venta) y NUNCA deben mostrarse en el catálogo de productos.
     */
    private static final java.util.Set<String> NOMBRES_INSUMOS_CRUDOS = new java.util.HashSet<>(java.util.Arrays.asList(
            "agua de coco", "espinaca", "apio", "pepino", "manzana verde", "limon", "limón", "jengibre", "menta", "piña",
            "semillas de calabaza", "papaya", "ajo", "betarraga", "zanahoria", "naranja", "platano", "plátano", "avena",
            "mantequilla de mani", "mantequilla de maní", "cilantro", "perejil", "espirulina", "chlorella",
            "vaso biodegradable 500ml", "tapa domo compostable", "bombilla de bambu / polipapel", "bombilla de bambú / polipapel", "bolsa kraft ecologica", "bolsa kraft ecológica",
            "caldo de huesos", "jengibre concentrado", "curcuma concentrada", "cúrcuma concentrada", "pimienta negra", "limon concentrado", "limón concentrado", "berries prensados", "botellita shot 60ml", "tapa botellita 60ml",
            "pulpa de pitahaya dragon", "pulpa de pitahaya dragón", "acai puro del amazonas", "açai puro del amazonas", "camu camu silvestre", "guarana en polvo", "guaraná en polvo", "leche de coco cremosa", "botella cristal exoticos 350ml", "botella cristal exóticos 350ml", "tapa dorada hermetica", "tapa dorada hermética",
            "porcion proteina vegana", "porción proteína vegana", "porcion creatina creapure", "porción creatina creapure", "porcion semillas de chia", "porción semillas de chía", "porcion colageno hidrolizado", "porción colágeno hidrolizado", "porcion frutos rojos silvestres", "porción frutos rojos silvestres", "porcion cacao organico", "porción cacao orgánico"
    ));

    private boolean esProductoCatalogoValido(Producto p) {
        if (p == null) return false;
        String cat = p.getCategoria() != null ? p.getCategoria().trim().toLowerCase() : "";
        String nom = p.getNombre() != null ? p.getNombre().trim().toLowerCase() : "";
        String desc = p.getDescripcion() != null ? p.getDescripcion().toLowerCase() : "";

        if (cat.contains("personalizado") || cat.contains("custom") || cat.contains("tesoreria")) {
            return false;
        }
        if (cat.contains("arma") || cat.contains("porcion") || nom.contains("porción") || nom.contains("porcion") || desc.contains("conectado a bodega")) {
            return false;
        }
        if (nom.startsWith("batido armado") || nom.startsWith("batido personalizado")) {
            return false;
        }
        if (cat.contains("packaging") || cat.contains("vaso") || cat.contains("insumo") ||
            nom.contains("vaso") || nom.contains("tapa ") || nom.contains("botellita") || nom.contains("bombilla") || nom.contains("bolsa ")) {
            return false;
        }
        String nomNorm = normalizar(nom);
        // Proteger explícitamente productos reales
        if (nomNorm.contains("pulpasdetox") || nomNorm.contains("pulpasdesparasitantes") ||
            nomNorm.contains("pulpascardio") || nomNorm.contains("pulpasgainer") ||
            nomNorm.contains("pulpasquelantes") || nomNorm.contains("pack") || nomNorm.contains("dragonimperial")) {
            return true;
        }
        for (String ins : NOMBRES_INSUMOS_CRUDOS) {
            String insNorm = normalizar(ins);
            if (nomNorm.equals(insNorm) || (nomNorm.startsWith(insNorm) && !nomNorm.contains("dragonimperial"))) {
                return false;
            }
        }
        if (insumoRepository != null) {
            try {
                for (com.gomezsystems.minierp.model.Insumo i : insumoRepository.findAll()) {
                    if (i.getNombre() != null) {
                        String iNorm = normalizar(i.getNombre());
                        if (!iNorm.isEmpty() && nomNorm.equals(iNorm)) {
                            return false;
                        }
                    }
                }
            } catch (Exception ignored) {}
        }
        return true;
    }

    private String normalizar(String str) {
        if (str == null) return "";
        String s = str.replace("Ã‘", "n").replace("Ã±", "n")
                      .replace("Ã¡", "a").replace("Ã©", "e").replace("Ã­", "i").replace("Ã³", "o").replace("Ãº", "u")
                      .replace("ñ", "n").replace("Ñ", "n");
        return java.text.Normalizer.normalize(s, java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replaceAll("[^a-zA-Z0-9]", "")
                .toLowerCase().trim();
    }

    @PostMapping
    public Producto guardar(@RequestBody Producto producto) {
        if (producto.getPrecio() != null && producto.getPrecio() > 0 && producto.getPrecio() <= 100.0) {
            producto.setPrecio(producto.getPrecio() * 1000.0);
        }
        if (producto.getDescuento() == null) {
            producto.setDescuento(0.0);
        }
        return productoRepository.save(producto);
    }

    @DeleteMapping("/{id}")
    public void eliminar(@PathVariable Long id) {
        productoRepository.deleteById(id);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Producto> actualizarProducto(@PathVariable Long id, @RequestBody Producto nuevoProducto) {
        return productoRepository.findById(id).map(prod -> {
            if (nuevoProducto.getNombre() != null) prod.setNombre(nuevoProducto.getNombre());
            if (nuevoProducto.getCategoria() != null) prod.setCategoria(nuevoProducto.getCategoria());
            if (nuevoProducto.getPrecio() != null) {
                Double pr = nuevoProducto.getPrecio();
                if (pr > 0 && pr <= 100.0) pr = pr * 1000.0;
                nuevoProducto.setPrecio(pr);
                prod.setPrecio(pr);
            }
            if (nuevoProducto.getDescuento() != null) prod.setDescuento(nuevoProducto.getDescuento());
            if (nuevoProducto.getImagen() != null) prod.setImagen(nuevoProducto.getImagen());
            if (nuevoProducto.getModelo3d() != null) prod.setModelo3d(nuevoProducto.getModelo3d());
            if (nuevoProducto.getDescripcion() != null) prod.setDescripcion(nuevoProducto.getDescripcion());
            if (nuevoProducto.getSucursal() != null) prod.setSucursal(nuevoProducto.getSucursal());
            if (nuevoProducto.getStock() != null) prod.setStock(nuevoProducto.getStock());
            Producto guardado = productoRepository.save(prod);

            // Sincronizar automáticamente con Suministros Físicos: Vasos y Packaging si es batido 500 mls
            if (esProducto500(prod) && nuevoProducto.getStock() != null) {
                try {
                    sincronizarStockVasosBodega(prod.getSucursal(), nuevoProducto.getStock());
                } catch (Exception ignored) {}
            }

            // Sincronizar automáticamente con la Bodega de Insumos si es de Arma tu Batido
            String catProd = prod.getCategoria() != null ? prod.getCategoria().toLowerCase() : "";
            if (catProd.contains("arma") || catProd.contains("batido")) {
                try {
                    String nomProdNorm = normalizar(prod.getNombre());
                    for (com.gomezsystems.minierp.model.Insumo ins : insumoRepository.findAll()) {
                        String nomInsNorm = normalizar(ins.getNombre());
                        if (nomInsNorm.equals(nomProdNorm) || nomInsNorm.contains(nomProdNorm) || nomProdNorm.contains(nomInsNorm)) {
                            if (nuevoProducto.getPrecio() != null) ins.setPrecio(nuevoProducto.getPrecio());
                            if (nuevoProducto.getDescuento() != null) ins.setDescuento(nuevoProducto.getDescuento());
                            if (nuevoProducto.getImagen() != null && !nuevoProducto.getImagen().isBlank()) ins.setImagen(nuevoProducto.getImagen().trim());
                            if (nuevoProducto.getStock() != null) ins.setUnidadActual(nuevoProducto.getStock().doubleValue());
                            insumoRepository.save(ins);
                        }
                    }
                } catch (Exception ignored) {}
            }

            // Sincronizar precio y descuento en duplicados con el mismo nombre si se actualizó
            if (prod.getNombre() != null && !prod.getNombre().trim().isEmpty()) {
                String nombreBase = prod.getNombre().trim();
                for (Producto p : productoRepository.findAll()) {
                    if (p.getId() != null && !p.getId().equals(prod.getId()) &&
                        p.getNombre() != null && p.getNombre().trim().equalsIgnoreCase(nombreBase)) {
                        if (nuevoProducto.getPrecio() != null) p.setPrecio(nuevoProducto.getPrecio());
                        if (nuevoProducto.getDescuento() != null) p.setDescuento(nuevoProducto.getDescuento());
                        productoRepository.save(p);
                    }
                }
            }
            return ResponseEntity.ok(guardado);
        }).orElse(ResponseEntity.notFound().build());
    }

    private void sincronizarStockVasosBodega(String sucursal, Integer nuevoStock) {
        if (nuevoStock == null) return;
        List<com.gomezsystems.minierp.model.Insumo> insumos = (sucursal != null && !sucursal.trim().isEmpty())
                ? insumoRepository.findBySucursal(sucursal)
                : insumoRepository.findAll();
        for (com.gomezsystems.minierp.model.Insumo ins : insumos) {
            String c = ins.getCategoria() != null ? ins.getCategoria().toLowerCase() : "";
            String s = ins.getSubcategoria() != null ? ins.getSubcategoria().toLowerCase() : "";
            String n = ins.getNombre() != null ? ins.getNombre().toLowerCase() : "";
            if ((c.contains("vaso") || c.contains("packaging") || s.contains("packaging")) && n.contains("vaso")) {
                ins.setUnidadActual(nuevoStock.doubleValue());
                insumoRepository.save(ins);
            }
        }
        // Sincronizar los demás productos de 500 mls en esa sucursal
        List<Producto> productosSucursal = (sucursal != null && !sucursal.trim().isEmpty())
                ? productoRepository.findBySucursal(sucursal)
                : productoRepository.findAll();
        for (Producto p : productosSucursal) {
            if (esProducto500(p)) {
                p.setStock(nuevoStock);
                productoRepository.save(p);
            }
        }
    }

    @PutMapping("/{id}/precio")
    public ResponseEntity<Producto> actualizarPrecio(@PathVariable Long id, @RequestParam Double precio) {
        final Double precioFinal = (precio != null && precio > 0 && precio <= 100.0) ? precio * 1000.0 : precio;
        return productoRepository.findById(id).map(prod -> {
            prod.setPrecio(precioFinal);
            Producto guardado = productoRepository.save(prod);

            // Sincronizar precio en todos los duplicados con el mismo nombre
            if (prod.getNombre() != null && !prod.getNombre().trim().isEmpty()) {
                String nombreBase = prod.getNombre().trim();
                for (Producto p : productoRepository.findAll()) {
                    if (p.getId() != null && !p.getId().equals(prod.getId()) &&
                        p.getNombre() != null && p.getNombre().trim().equalsIgnoreCase(nombreBase)) {
                        p.setPrecio(precioFinal);
                        productoRepository.save(p);
                    }
                }
            }
            return ResponseEntity.ok(guardado);
        }).orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/{id}/descuento")
    public ResponseEntity<Producto> actualizarDescuento(@PathVariable Long id, @RequestParam Double descuento) {
        final Double descFinal = (descuento != null && descuento >= 0.0) ? descuento : 0.0;
        return productoRepository.findById(id).map(prod -> {
            prod.setDescuento(descFinal);
            Producto guardado = productoRepository.save(prod);

            // Sincronizar descuento en todos los duplicados con el mismo nombre
            if (prod.getNombre() != null && !prod.getNombre().trim().isEmpty()) {
                String nombreBase = prod.getNombre().trim();
                for (Producto p : productoRepository.findAll()) {
                    if (p.getId() != null && !p.getId().equals(prod.getId()) &&
                        p.getNombre() != null && p.getNombre().trim().equalsIgnoreCase(nombreBase)) {
                        p.setDescuento(descFinal);
                        productoRepository.save(p);
                    }
                }
            }
            return ResponseEntity.ok(guardado);
        }).orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/{id}/ajustar-stock")
    public ResponseEntity<String> ajustarStock(@PathVariable Long id, @RequestParam int cantidad) {
        return productoRepository.findById(id).map(prod -> {
            prod.setStock(cantidad);
            productoRepository.save(prod);
            if (esProducto500(prod)) {
                sincronizarStockVasosBodega(prod.getSucursal(), cantidad);
            }
            return ResponseEntity.ok("Stock ajustado sin requerir descuento molecular");
        }).orElse(ResponseEntity.badRequest().body("Producto no encontrado"));
    }

    // 🚨 RUTA DE EMERGENCIA: Limpia toda la base de datos de productos 🚨
    @GetMapping("/limpiar")
    public String limpiarTodo() {
        productoRepository.deleteAll();
        return "Catálogo borrado por completo. La base de datos está limpia.";
    }

    // 🚀 CARGA MASIVA INTELIGENTE (Soporta saltos de línea y viñetas en descripciones)
    @PostMapping("/cargar-csv")
    public ResponseEntity<String> cargarDesdeCSV(
            @RequestParam("file") MultipartFile file,
            @RequestParam("sucursal") String sucursal) {

        if (file.isEmpty()) {
            return ResponseEntity.badRequest().body("El archivo está vacío");
        }

        // Usamos BufferedReader para poder leer el archivo caracter por caracter sin errores
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8))) {

            List<String[]> filas = parseCsv(reader);
            if (filas.isEmpty() || filas.size() == 1) return ResponseEntity.badRequest().body("El CSV está vacío o solo tiene títulos.");

            String[] cabeceras = filas.get(0);
            int idxProducto = -1, idxImagen = -1, idxDesc = -1, idxCat = -1, idxPrecio = -1, idxDto = -1;

            // Mapeo Automático de Columnas
            for (int i = 0; i < cabeceras.length; i++) {
                String c = cabeceras[i].trim().toUpperCase().replace("\"", "");
                if (c.equals("PRODUCTO") || c.equals("NOMBRE") || c.equals("BATIDO")) idxProducto = i;
                else if (c.equals("IMAGEN") || c.equals("FOTO") || c.equals("URL")) idxImagen = i;
                else if (c.equals("DESCRIPCION") || c.equals("DETALLE")) idxDesc = i;
                else if (c.equals("CATEGORIA") || c.equals("TIPO")) idxCat = i;
                else if (c.equals("PRECIO") || c.equals("VALOR")) idxPrecio = i;
                else if (c.contains("DESCUENTO") || c.contains("DTO") || c.contains("OFF")) idxDto = i;
            }

            if (idxProducto == -1) {
                return ResponseEntity.badRequest().body("Error: El Excel debe tener una columna llamada 'PRODUCTO' o 'NOMBRE'.");
            }

            List<Producto> nuevosProductos = new ArrayList<>();

            // Leer los datos saltando la fila 0 (que son los títulos)
            for (int i = 1; i < filas.size(); i++) {
                String[] valores = filas.get(i);

                try {
                    Producto p = new Producto();

                    if (valores.length > idxProducto) p.setNombre(valores[idxProducto].trim());

                    // Si la fila está vacía o no tiene nombre, la ignoramos (evita basura)
                    if (p.getNombre() == null || p.getNombre().isEmpty()) continue;

                    if (idxImagen != -1 && valores.length > idxImagen) p.setImagen(valores[idxImagen].trim());
                    if (idxDesc != -1 && valores.length > idxDesc) p.setDescripcion(valores[idxDesc].trim());
                    if (idxCat != -1 && valores.length > idxCat) p.setCategoria(valores[idxCat].trim());

                    if (idxPrecio != -1 && valores.length > idxPrecio) {
                        String txt = valores[idxPrecio].replaceAll("[^0-9.]", "");
                        if (!txt.isEmpty()) {
                            double val = Double.parseDouble(txt);
                            if (val > 0 && val <= 100.0) val = val * 1000.0;
                            p.setPrecio(val);
                        }
                    }

                    if (idxDto != -1 && valores.length > idxDto) {
                        String txt = valores[idxDto].replaceAll("[^0-9.]", "");
                        if (!txt.isEmpty()) p.setDescuento(Double.parseDouble(txt));
                    } else {
                        p.setDescuento(0.0);
                    }

                    p.setSucursal(sucursal);
                    p.setStock(0);
                    nuevosProductos.add(p);

                } catch (Exception e) {
                    continue;
                }
            }

            productoRepository.saveAll(nuevosProductos);
            return ResponseEntity.ok("¡Éxito! " + nuevosProductos.size() + " batidos subidos correctamente a " + sucursal);

        } catch (Exception e) {
            return ResponseEntity.status(500).body("Error interno procesando el archivo: " + e.getMessage());
        }
    }

    // Lector manual de CSV para soportar comillas y Enters dentro de las celdas de Excel
    private List<String[]> parseCsv(BufferedReader reader) throws Exception {
        List<String[]> records = new ArrayList<>();
        List<String> currentRecord = new ArrayList<>();
        StringBuilder currentField = new StringBuilder();
        boolean inQuotes = false;
        int ch;

        while ((ch = reader.read()) != -1) {
            char c = (char) ch;
            if (inQuotes) {
                if (c == '"') {
                    reader.mark(1);
                    int next = reader.read();
                    if (next == '"') {
                        currentField.append('"');
                    } else {
                        inQuotes = false;
                        if (next != -1) reader.reset();
                    }
                } else {
                    currentField.append(c);
                }
            } else {
                if (c == '"') {
                    inQuotes = true;
                } else if (c == ',' || c == ';') {
                    currentRecord.add(currentField.toString());
                    currentField.setLength(0);
                } else if (c == '\n' || c == '\r') {
                    // Ignora líneas completamente en blanco
                    if (currentField.length() > 0 || !currentRecord.isEmpty()) {
                        currentRecord.add(currentField.toString());
                        records.add(currentRecord.toArray(new String[0]));
                        currentRecord.clear();
                        currentField.setLength(0);
                    }
                    if (c == '\r') {
                        reader.mark(1);
                        int next = reader.read();
                        if (next != -1 && next != '\n') reader.reset();
                    }
                } else {
                    currentField.append(c);
                }
            }
        }
        if (currentField.length() > 0 || !currentRecord.isEmpty()) {
            currentRecord.add(currentField.toString());
            records.add(currentRecord.toArray(new String[0]));
        }
        return records;
    }
}