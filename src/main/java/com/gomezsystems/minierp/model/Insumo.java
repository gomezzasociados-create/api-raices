package com.gomezsystems.minierp.model;

import jakarta.persistence.*;

@Entity
@Table(name = "insumos")
public class Insumo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long idInsumo;

    private String nombre;
    private Double unidadActual;
    private Double cantidadPorcion;
    private String medida;

    // --- ETIQUETA MULTI-NODO ---
    private String sucursal;

    // --- NUEVO: CLASIFICACIÓN DE BODEGA ---
    private String categoria;
    private String subcategoria; // Subcategoría para Arma tu Batido (Base, Semillas, Frutas, Vegetales, Suplementos, Frutos Secos)
    @Column(columnDefinition = "TEXT")
    private String imagen;

    @Column(columnDefinition = "TEXT")
    private String modelo3d;

    private Double precio; // <--- PRECIO DE COMPRA POR PORCIÓN (EN ARMA TU BATIDO) O PRECIO BASE (KILO/LITRO/UNIDAD EN OTRAS BODEGAS)
    private Double precioKilo; // <--- PRECIO POR KILO / LITRO / ENVASE BASE (PARA CALCULAR PRECIO DE LA PORCIÓN AUTOMÁTICAMENTE)
    private String unidadPrecio; // Unidad del precio base: Unidad, Kilo, Paquete, Caja, Mililitro, Litro
    private Double unidadesPorEnvase; // Cantidad de unidades que trae el Paquete o la Caja
    private Double precioVenta; // <--- PRECIO DE VENTA POR PORCIÓN EN EL MENÚ DEL FRONTEND (ARMA TU BATIDO)
    private Double margenPorcentaje; // <--- % MARGEN REAL (1 - %) APLICADO AL INSUMO
    private Double descuento = 0.0;

    // --- PARCHE DE COMPATIBILIDAD CON BD ANTIGUA ---
    @Column(name = "id_sucursal")
    private Long idSucursal = 1L;

    @Column(name = "stock_actual")
    private Double stockActualDummy = 0.0;

    @Column(name = "unidad_medida")
    private String unidadMedidaDummy = "N/A";

    @Transient
    private String actorAdmin; // Para registrar KARDEX desde Front-End

    // Getters y Setters
    public Long getIdInsumo() { return idInsumo; }
    public void setIdInsumo(Long idInsumo) { this.idInsumo = idInsumo; }

    public String getActorAdmin() { return actorAdmin; }
    public void setActorAdmin(String actorAdmin) { this.actorAdmin = actorAdmin; }

    public String getNombre() { return nombre; }
    public void setNombre(String nombre) { this.nombre = nombre; }

    public Double getUnidadActual() { return unidadActual; }
    public void setUnidadActual(Double unidadActual) { this.unidadActual = unidadActual; }

    public Double getCantidadPorcion() { return cantidadPorcion; }
    public void setCantidadPorcion(Double cantidadPorcion) { this.cantidadPorcion = cantidadPorcion; }

    public String getMedida() { return medida; }
    public void setMedida(String medida) { this.medida = medida; }

    public String getSucursal() { return sucursal; }
    public void setSucursal(String sucursal) { this.sucursal = sucursal; }

    public String getCategoria() { return categoria; }
    public void setCategoria(String categoria) { this.categoria = categoria; }

    public String getSubcategoria() { return subcategoria; }
    public void setSubcategoria(String subcategoria) { this.subcategoria = subcategoria; }

    public Double getPrecio() { return precio; }
    public void setPrecio(Double precio) { this.precio = precio; }

    public Double getPrecioKilo() { return precioKilo; }
    public void setPrecioKilo(Double precioKilo) { this.precioKilo = precioKilo; }

    public Double getPrecioVenta() { return precioVenta; }
    public void setPrecioVenta(Double precioVenta) { this.precioVenta = precioVenta; }

    public Double getMargenPorcentaje() { return margenPorcentaje; }
    public void setMargenPorcentaje(Double margenPorcentaje) { this.margenPorcentaje = margenPorcentaje; }

    public String getImagen() { return imagen; }
    public void setImagen(String imagen) { this.imagen = imagen; }

    public String getModelo3d() { return modelo3d; }
    public void setModelo3d(String modelo3d) { this.modelo3d = modelo3d; }

    public Double getDescuento() { return descuento != null ? descuento : 0.0; }
    public void setDescuento(Double descuento) { this.descuento = (descuento != null) ? descuento : 0.0; }

    public String getUnidadPrecio() { return unidadPrecio; }
    public void setUnidadPrecio(String unidadPrecio) { this.unidadPrecio = unidadPrecio; }

    public Double getUnidadesPorEnvase() { return unidadesPorEnvase; }
    public void setUnidadesPorEnvase(Double unidadesPorEnvase) { this.unidadesPorEnvase = unidadesPorEnvase; }
}