"use client";
import { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import {
  motion,
  AnimatePresence,
  MotionConfig,
  useDragControls,
  useReducedMotion,
} from "framer-motion";
import Snowfall from "react-snowfall";
import Link from "next/link";
import { Minus, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import productosMinoristaRaw from "@/public/db/productos_final.json";
import productosMayoristaRaw from "@/public/db/bolsones.json";
import tiendaInsumosRaw from "@/public/db/tienda-insumos.json";
import { usePedidoPersistente } from "@/lib/usePedidoPersistente";
import BotonPedido from "@/components/BotonPedido";

// --- Tipos de Datos ---
interface Presentacion {
  detalle: string;
  precio: string;
}

interface Producto {
  producto: string;
  categoria: string;
  sabores?: string[];
  ingredientes?: string[]; // Agregamos "ingredientes" para los Mix y Especias
  colores?: string[]; // Solo insumos
  img?: string; // Solo insumos: foto propia del producto
  presentaciones: Presentacion[];
}

type Tienda = "ALIMENTOS" | "INSUMOS";

// --- Parseo seguro del JSON ---
type RawJson = { productos: Producto[] } | Producto[];

const parsedRawMin = productosMinoristaRaw as unknown as RawJson;
const parsedRawMay = productosMayoristaRaw as unknown as RawJson;

const productosMinorista: Producto[] = Array.isArray(parsedRawMin)
  ? parsedRawMin
  : parsedRawMin.productos || [];

const productosMayorista: Producto[] = Array.isArray(parsedRawMay)
  ? parsedRawMay
  : parsedRawMay.productos || [];

// Insumos: presentaciones ordenadas de menor a mayor precio
const productosInsumos: Producto[] = (
  tiendaInsumosRaw.productos as Producto[]
).map((p) => ({
  ...p,
  presentaciones: [...p.presentaciones].sort(
    (a, b) => parsePrecioBase(a.precio) - parsePrecioBase(b.precio),
  ),
}));

function parsePrecioBase(precioStr: string) {
  return (
    parseFloat(
      precioStr.replace("$", "").replace(/\./g, "").replace(",", ".").trim(),
    ) || 0
  );
}

// 1. NUEVAS CATEGORÍAS DEL CLIENTE
const CATEGORIAS_ALFABETICO = [
  "CEREALES",
  "CONDIMENTOS Y ESPECIAS",
  "FRUTOS SECOS, DESHIDRATADAS Y SEMILLAS",
  "GALLETITAS INTEGRALES",
  "GOLOSINAS",
  "MERCADERÍA VARIAS",
  "PANIFICADOS Y REPOSTERÍA",
  "SALES NATURALES Y ACEITES",
  "SNACKS",
  "YERBAS, REMEDIOS NATURALES Y TÉ",
];

// --- MAPA DE IMÁGENES SEGÚN LA CARPETA PUBLIC ---
const IMAGENES_CATEGORIAS: Record<string, string> = {
  CEREALES: "/categorias/cereales.webp",
  "CONDIMENTOS Y ESPECIAS": "/categorias/condimentos.webp",
  "FRUTOS SECOS, DESHIDRATADAS Y SEMILLAS": "/categorias/frutos-secos.webp",
  "GALLETITAS INTEGRALES": "/categorias/galletitas.webp",
  GOLOSINAS: "/categorias/golosinas.webp",
  "MERCADERÍA VARIAS": "/categorias/mercaderia.webp",
  "PANIFICADOS Y REPOSTERÍA": "/categorias/panificados.webp",
  "SALES NATURALES Y ACEITES": "/categorias/sales-aceites.webp",
  SNACKS: "/categorias/snacks.webp",
  "YERBAS, REMEDIOS NATURALES Y TÉ": "/categorias/yerbas.webp",
};

const FILTROS_POR_TIENDA: Record<Tienda, string[]> = {
  ALIMENTOS: ["TODOS", ...CATEGORIAS_ALFABETICO],
  INSUMOS: ["TODOS", "DESCARTABLES", "LIBRERÍA"],
};

const NOMBRE_TIENDA: Record<Tienda, string> = {
  ALIMENTOS: "Alimentos",
  INSUMOS: "Descartables y librería",
};

// Los nombres de insumos vienen en MAYÚSCULAS: "CINTA DE EMBALAR" -> "Cinta de embalar".
// Las palabras con números (48MM, A4) quedan como están.
const nombreVisible = (nombre: string) => {
  if (nombre !== nombre.toUpperCase()) return nombre;
  const t = nombre
    .split(" ")
    .map((w) => (/\d/.test(w) ? w : w.toLowerCase()))
    .join(" ");
  return t.charAt(0).toUpperCase() + t.slice(1);
};

// Nombre de categoría en tipo oración: "FRUTOS SECOS" -> "Frutos secos"
const nombreCategoria = (cat: string) =>
  cat === "TODOS"
    ? "Todos"
    : cat.charAt(0) + cat.slice(1).toLowerCase();

const precioDesde = (prod: { presentaciones: { precio: string }[] }) => {
  const precios = prod.presentaciones
    .map((p) => parsePrecio(p.precio))
    .filter((n) => n > 0);
  return precios.length ? Math.min(...precios) : 0;
};

const parsePrecio = (precioStr: string | number) => {
  if (!precioStr) return 0;
  const str = precioStr.toString();
  return parseFloat(
    str.replace("$", "").replace(/\./g, "").replace(",", ".").trim(),
  );
};

const formatPrecio = (numero: number) => {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
  }).format(numero);
};

// Precio sin centavos para las cards: "$ 7.600"
const formatPrecioCorto = (numero: number) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(numero);

// --- FUNCIÓN PARA QUITAR ACENTOS ---
const quitarAcentos = (texto: string) => {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
};

// --- FUNCIÓN UTILITARIA INTELIGENTE ---
const normalizarCategoria = (prod: Producto) => {
  const cat = (prod.categoria || "").toLowerCase().trim();
  const nombre = (prod.producto || "").toLowerCase().trim();

  // Insumos
  if (cat === "destacables" || cat === "descartables") return "DESCARTABLES";
  if (["libreria", "librería", "manualidades", "electronica"].includes(cat))
    return "LIBRERÍA";

  if (cat.includes("condimentos")) return "CONDIMENTOS Y ESPECIAS";
  if (cat.includes("remedios") || cat.includes("teres"))
    return "YERBAS, REMEDIOS NATURALES Y TÉ";
  if (cat.includes("snacks")) return "SNACKS";
  if (cat.includes("cereales")) return "CEREALES";
  if (
    cat.includes("frutos secos") ||
    cat.includes("frutas deshidratadas") ||
    cat.includes("semillas")
  ) {
    return "FRUTOS SECOS, DESHIDRATADAS Y SEMILLAS";
  }
  if (cat.includes("galletitas")) return "GALLETITAS INTEGRALES";
  if (cat.includes("golosinas")) return "GOLOSINAS";
  if (nombre.startsWith("sal ") || nombre.includes("aceite")) {
    return "SALES NATURALES Y ACEITES";
  }
  if (cat.includes("panificados") || cat === "varios") {
    return "PANIFICADOS Y REPOSTERÍA";
  }
  return "MERCADERÍA VARIAS";
};

export default function CatalogoPageConParametros() {
  return (
    <Suspense>
      <CatalogoPage />
    </Suspense>
  );
}

function CatalogoPage() {
  const [tipoCatalogo, setTipoCatalogo] = useState<"MINORISTA" | "MAYORISTA">(
    "MINORISTA",
  );

  // ?tienda=insumos abre directo en Descartables y librería
  const parametros = useSearchParams();
  const [tienda, setTienda] = useState<Tienda>(() =>
    parametros.get("tienda") === "insumos" ? "INSUMOS" : "ALIMENTOS",
  );
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState("TODOS");
  const [busqueda, setBusqueda] = useState("");
  const [scrolled, setScrolled] = useState(false);
  const [modalCategoriasAbierto, setModalCategoriasAbierto] = useState(false);

  const [productoSeleccionado, setProductoSeleccionado] =
    useState<Producto | null>(null);

  const {
    carrito,
    setCarrito,
    nombreCliente,
    setNombreCliente,
    limpiarPedido,
  } = usePedidoPersistente();
  const [mostrarCarrito, setMostrarCarrito] = useState(false);

  const [saborElegido, setSaborElegido] = useState<string>("");
  const [colorElegido, setColorElegido] = useState<string>("");

  const cambiarTienda = (nueva: Tienda) => {
    setTienda(nueva);
    setCategoriaSeleccionada("TODOS");
    setBusqueda("");
    const url = new URL(window.location.href);
    if (nueva === "INSUMOS") url.searchParams.set("tienda", "insumos");
    else url.searchParams.delete("tienda");
    window.history.replaceState(null, "", url);
  };
  const [presentacionElegida, setPresentacionElegida] = useState<number>(0);
  const [cantidadElegida, setCantidadElegida] = useState<number>(1);

  useEffect(() => {
    const hayModalAbierto =
      productoSeleccionado !== null ||
      mostrarCarrito ||
      modalCategoriasAbierto;

    if (!hayModalAbierto) return;

    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = overflowAnterior;
    };
  }, [productoSeleccionado, mostrarCarrito, modalCategoriasAbierto]);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 300) {
        setScrolled(true);
      } else {
        setScrolled(false);
      }
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Escape cierra lo que esté abierto, de arriba hacia abajo.
  useEffect(() => {
    const alPresionar = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (mostrarCarrito) setMostrarCarrito(false);
      else if (productoSeleccionado) setProductoSeleccionado(null);
      else if (modalCategoriasAbierto) setModalCategoriasAbierto(false);
    };
    window.addEventListener("keydown", alPresionar);
    return () => window.removeEventListener("keydown", alPresionar);
  }, [mostrarCarrito, productoSeleccionado, modalCategoriasAbierto]);

  const productosDelTipo =
    tienda === "INSUMOS"
      ? productosInsumos
      : tipoCatalogo === "MINORISTA"
        ? productosMinorista
        : productosMayorista;
  const filtros = FILTROS_POR_TIENDA[tienda];

  const cantidadPorCategoria = useMemo(() => {
    const conteo: Record<string, number> = { TODOS: productosDelTipo.length };
    productosDelTipo.forEach((p) => {
      const cat = normalizarCategoria(p);
      conteo[cat] = (conteo[cat] || 0) + 1;
    });
    return conteo;
  }, [productosDelTipo]);

  const elegirCategoria = (cat: string) => {
    setCategoriaSeleccionada(cat);
    setBusqueda("");
    setModalCategoriasAbierto(false);
  };

  const productosFiltrados = useMemo(() => {
    let list: Producto[] = [...productosDelTipo];

    if (categoriaSeleccionada !== "TODOS") {
      list = list.filter(
        (p) => normalizarCategoria(p) === categoriaSeleccionada,
      );
    }

    if (busqueda.trim() !== "") {
      const termino = quitarAcentos(busqueda.toLowerCase());
      list = list.filter((p) => {
        const nombreProducto = quitarAcentos(p.producto.toLowerCase());
        return nombreProducto.includes(termino);
      });
    }

    return list.sort((a, b) => a.producto.localeCompare(b.producto));
  }, [categoriaSeleccionada, busqueda, productosDelTipo]);

  const abrirModalProducto = (prod: Producto) => {
    setProductoSeleccionado(prod);
    setCantidadElegida(1);
    setSaborElegido(
      prod.sabores && prod.sabores.length > 0 ? prod.sabores[0] : "Original",
    );
    setColorElegido(prod.colores && prod.colores.length > 0 ? prod.colores[0] : "");
    setPresentacionElegida(0);
  };

  const agregarAlCarrito = () => {
    if (!productoSeleccionado) return;

    const presentacionObj =
      productoSeleccionado.presentaciones[presentacionElegida];
    const precioNumerico = parsePrecio(presentacionObj.precio);
    const nombreProd = productoSeleccionado.producto;
    const detallePres = presentacionObj.detalle;
    const catNormalizada = normalizarCategoria(productoSeleccionado);

    const esInsumo = tienda === "INSUMOS";
    const prefijo = esInsumo ? "INS" : tipoCatalogo === "MINORISTA" ? "MIN" : "MAY";
    const idUnico = esInsumo
      ? `INS-${nombreProd}-${colorElegido}-${detallePres}`
      : `${prefijo}-${nombreProd}-${saborElegido}-${detallePres}`;

    setCarrito((prev) => {
      const existe = prev.find((item) => item.id_carrito === idUnico);
      if (existe) {
        return prev.map((item) =>
          item.id_carrito === idUnico
            ? { ...item, cantidad: item.cantidad + cantidadElegida }
            : item,
        );
      }
      return [
        ...prev,
        {
          id_carrito: idUnico,
          producto: nombreProd,
          categoria: catNormalizada,
          presentacionSeleccionada: detallePres,
          precioUnitario: precioNumerico,
          cantidad: cantidadElegida,
          ...(esInsumo
            ? { origen: "INSUMOS" as const, colorSeleccionado: colorElegido || undefined }
            : {
                origen: "ALIMENTOS" as const,
                tipoVenta: tipoCatalogo,
                saborSeleccionado: saborElegido,
              }),
        },
      ];
    });
    setProductoSeleccionado(null);
  };

  const eliminarDelCarrito = (id_carrito: string) => {
    setCarrito((prev) => prev.filter((item) => item.id_carrito !== id_carrito));
  };

  const totalCarrito = carrito.reduce(
    (total, item) => total + item.precioUnitario * item.cantidad,
    0,
  );

  // El bolso se separa por tienda: lo de Alimentos y lo de Descartables y librería
  const gruposBolso = (["ALIMENTOS", "INSUMOS"] as const)
    .map((origen) => {
      const items = carrito.filter((i) => i.origen === origen);
      return {
        origen,
        titulo: NOMBRE_TIENDA[origen],
        items,
        subtotal: items.reduce((t, i) => t + i.precioUnitario * i.cantidad, 0),
      };
    })
    .filter((g) => g.items.length > 0);

  const armarPedidoWhatsApp = () => {
    if (!nombreCliente.trim())
      return alert("Por favor, ingresá tu Nombre o el de tu Empresa.");

    let texto = `Hola El Rey del Maní. Soy ${nombreCliente.trim()}.\nQuiero hacer el siguiente pedido:\n\n`;

    gruposBolso.forEach((grupo) => {
      texto += `*${grupo.titulo.toUpperCase()}*\n`;
      grupo.items.forEach((item) => {
        const tipoTag =
          item.origen === "ALIMENTOS"
            ? item.tipoVenta === "MAYORISTA"
              ? "[MAYORISTA] "
              : "[MINORISTA] "
            : "";
        texto += `- ${tipoTag}${item.cantidad}x ${nombreVisible(item.producto)}\n`;
        if (item.saborSeleccionado && item.saborSeleccionado !== "Original") {
          texto += `   Sabor: ${item.saborSeleccionado}\n`;
        }
        if (item.colorSeleccionado) {
          texto += `   Color: ${item.colorSeleccionado}\n`;
        }
        texto += `   Detalle: ${item.presentacionSeleccionada}\n`;
        texto += `   Subtotal: ${formatPrecio(item.precioUnitario * item.cantidad)}\n\n`;
      });
      texto += `Subtotal ${grupo.titulo.toLowerCase()}: ${formatPrecio(grupo.subtotal)}\n\n`;
    });

    texto += `Total a pagar: ${formatPrecio(totalCarrito)}\n`;
    texto += `Método de pago: Efectivo\n\nMuchas gracias.`;

    window.open(
      `https://wa.me/5493704569418?text=${encodeURIComponent(texto)}`,
      "_blank",
    );
    limpiarPedido();
    setMostrarCarrito(false);
  };

  const productoActual = productoSeleccionado;
  const arrastreBolso = useDragControls();
  const reducirMovimiento = useReducedMotion();
  const presentacionActual =
    productoActual?.presentaciones[presentacionElegida];
  const totalElegido = presentacionActual
    ? parsePrecio(presentacionActual.precio) * cantidadElegida
    : 0;

  return (
    <MotionConfig reducedMotion="user">
    <main className="font-ui relative min-h-screen bg-[#F7F2E8] pb-32 text-[#2B1A0E] selection:bg-[#2B1A0E] selection:text-[#F2C02D]">
      {!reducirMovimiento && (
        <Snowfall
          color="#FFFFFF"
          snowflakeCount={60}
          radius={[0.8, 2.6]}
          speed={[0.4, 1.4]}
          wind={[-0.4, 1.2]}
          style={{ position: "fixed", inset: 0, width: "100vw", height: "100vh", zIndex: 30, pointerEvents: "none", filter: "drop-shadow(0 0 1.5px rgba(122,90,28,0.45))" }}
        />
      )}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Montserrat:wght@600;700;800&display=swap');
        .font-display { font-family: 'Montserrat', sans-serif; }
        .font-ui      { font-family: 'Inter', sans-serif; }
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

      <div className="mx-auto w-full max-w-7xl px-5 pt-6 md:px-12 md:pt-8">
        {/* ── BARRA SUPERIOR: volver al inicio + tiendas ── */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex h-11 items-center gap-2 rounded-full pr-2 text-sm font-semibold text-[#2B1A0E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B1A0E]"
          >
            <svg className="h-auto w-5 text-[#D9A31A]" viewBox="0 0 100 60" fill="currentColor" aria-hidden="true">
              <path d="M10,50 L90,50 L100,20 L75,35 L50,10 L25,35 L0,20 Z" />
            </svg>
            <span className="font-display font-extrabold uppercase tracking-[0.08em]">El Rey del Maní</span>
          </Link>

          <div
            role="tablist"
            aria-label="Tienda"
            className="flex w-full rounded-full bg-[#EBE2D1] p-1 sm:w-auto"
          >
            {(["ALIMENTOS", "INSUMOS"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tienda === t}
                onClick={() => cambiarTienda(t)}
                className={`h-11 flex-1 whitespace-nowrap rounded-full px-5 text-sm font-semibold transition-[background-color,color] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B1A0E] sm:flex-none ${tienda === t ? "bg-[#2B1A0E] text-[#F7F2E8]" : "text-[#4A3826] hover:text-[#2B1A0E]"}`}
              >
                {NOMBRE_TIENDA[t]}
              </button>
            ))}
          </div>
        </div>

        {/* ── ENCABEZADO ── */}
        <header className="mt-12 flex flex-col gap-6 md:mt-16 md:flex-row md:items-end md:justify-between">
          <div>
            <h1
              className="font-display text-balance font-extrabold leading-[0.98] tracking-[-0.035em]"
              style={{ fontSize: "clamp(2.4rem, 5vw, 4.2rem)" }}
            >
              {NOMBRE_TIENDA[tienda]}
            </h1>
            <p className="mt-4 max-w-[34rem] text-pretty text-lg leading-relaxed text-[#4A3826]">
              {tienda === "ALIMENTOS" ? (
                <>
                  {productosMinorista.length} productos por menor y{" "}
                  {productosMayorista.length} bolsones por mayor.
                </>
              ) : (
                <>
                  {productosInsumos.length} productos para tu negocio, la
                  oficina o la escuela.
                </>
              )}{" "}
              Elegí, sumá al bolso y mandá el pedido por WhatsApp.
            </p>
          </div>

          {tienda === "ALIMENTOS" && (
            <div
              role="group"
              aria-label="Tipo de compra"
              className="inline-flex self-start rounded-full bg-[#EBE2D1] p-1 md:self-auto"
            >
              {(["MINORISTA", "MAYORISTA"] as const).map((tipo) => (
                <button
                  key={tipo}
                  type="button"
                  aria-pressed={tipoCatalogo === tipo}
                  onClick={() => {
                    setTipoCatalogo(tipo);
                    setBusqueda("");
                    setCategoriaSeleccionada("TODOS");
                  }}
                  className={`h-11 rounded-full px-6 text-sm font-semibold transition-[background-color,color] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B1A0E] ${tipoCatalogo === tipo ? "bg-[#2B1A0E] text-[#F7F2E8]" : "text-[#4A3826] hover:text-[#2B1A0E]"}`}
                >
                  {tipo === "MINORISTA" ? "Por menor" : "Por mayor"}
                </button>
              ))}
            </div>
          )}
        </header>

        {/* ── BUSCADOR + FILTROS ── */}
        <div className="mt-10 flex flex-col gap-4">
          <div className="flex gap-3">
            <label className="relative flex-1">
              <span className="sr-only">Buscar productos</span>
              <Search
                className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#7A5A1C]"
                aria-hidden="true"
              />
              <input
                type="search"
                placeholder={tienda === "ALIMENTOS" ? "Buscar: maní, orégano, granola…" : "Buscar: cinta, bandeja, lápices…"}
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="h-13 w-full rounded-full bg-white pl-13 pr-5 text-base text-[#2B1A0E] outline-none ring-1 ring-[#2B1A0E]/10 transition-shadow placeholder:text-[#8C7660] focus:ring-2 focus:ring-[#2B1A0E]"
              />
            </label>

            {/* Celular: un solo botón que abre todas las categorías */}
            <button
              type="button"
              onClick={() => setModalCategoriasAbierto(true)}
              aria-haspopup="dialog"
              className="inline-flex h-13 shrink-0 items-center gap-2 rounded-full bg-[#2B1A0E] px-5 text-sm font-semibold text-[#F7F2E8] transition-[scale] duration-150 ease-out active:scale-[0.97] md:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              Filtros
              {categoriaSeleccionada !== "TODOS" && (
                <span className="ml-0.5 h-2 w-2 rounded-full bg-[#F2C02D]" aria-label="(1 activo)" />
              )}
            </button>
          </div>

          {/* Compu: categorías a la vista */}
          <div
            role="group"
            aria-label="Categorías"
            className="hidden flex-wrap gap-2 md:flex"
          >
            {filtros.filter((cat) => cantidadPorCategoria[cat]).map((cat) => {
              const activa = categoriaSeleccionada === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={activa}
                  onClick={() => elegirCategoria(cat)}
                  className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium transition-[background-color,color] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B1A0E] ${activa ? "bg-[#2B1A0E] text-[#F7F2E8]" : "bg-white text-[#2B1A0E] hover:bg-[#EBE2D1]"}`}
                >
                  {nombreCategoria(cat)}
                  <span className={`tabular-nums ${activa ? "text-[#F2C02D]" : "text-[#8C7660]"}`}>
                    {cantidadPorCategoria[cat]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Celular: qué filtro está puesto */}
          {categoriaSeleccionada !== "TODOS" && (
            <div className="flex items-center gap-2 md:hidden">
              <span className="text-sm text-[#4A3826]">Viendo:</span>
              <button
                type="button"
                onClick={() => elegirCategoria("TODOS")}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white pl-3.5 pr-2.5 text-sm font-medium"
              >
                {nombreCategoria(categoriaSeleccionada)}
                <X className="h-4 w-4" aria-hidden="true" />
                <span className="sr-only">Quitar filtro</span>
              </button>
            </div>
          )}
        </div>

        {/* ── BANNER DE CATEGORÍA ── */}
        <AnimatePresence mode="wait" initial={false}>
          {categoriaSeleccionada !== "TODOS" && IMAGENES_CATEGORIAS[categoriaSeleccionada] && (
            <motion.div
              key={categoriaSeleccionada}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
              className="relative mt-8 h-36 overflow-hidden rounded-[28px] md:h-48"
            >
              <Image
                src={IMAGENES_CATEGORIAS[categoriaSeleccionada] || "/logo.png"}
                alt=""
                fill
                sizes="(max-width: 1280px) 100vw, 1184px"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-[#2B1A0E]/55" />
              <h2
                className="font-display absolute bottom-5 left-6 right-6 text-balance font-extrabold leading-[1] tracking-[-0.03em] text-white md:bottom-7 md:left-8"
                style={{ fontSize: "clamp(1.6rem, 3.4vw, 2.8rem)" }}
              >
                {nombreCategoria(categoriaSeleccionada)}
              </h2>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── GRILLA ── */}
        <p className="mt-8 text-sm text-[#4A3826]" aria-live="polite">
          {productosFiltrados.length}{" "}
          {productosFiltrados.length === 1 ? "producto" : "productos"}
        </p>

        {productosFiltrados.length === 0 ? (
          <div className="mt-6 rounded-[28px] bg-white px-6 py-16 text-center">
            <p className="font-display text-xl font-bold">
              No encontramos “{busqueda}”.
            </p>
            <p className="mt-2 text-[#4A3826]">
              Probá con otra palabra o escribinos y te decimos si lo tenemos.
            </p>
          </div>
        ) : (
          <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 lg:grid-cols-4">
            {productosFiltrados.map((prod) => {
              const cat = normalizarCategoria(prod);
              const desde = precioDesde(prod);
              const variantes = prod.presentaciones.length;
              return (
                <li key={`${tienda}-${tipoCatalogo}-${prod.producto}`}>
                  <button
                    type="button"
                    onClick={() => abrirModalProducto(prod)}
                    className="group flex h-full w-full flex-col overflow-hidden rounded-[24px] bg-white text-left transition-[scale] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2B1A0E] active:scale-[0.98]"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EBE2D1]">
                      {prod.img ? (
                        <Image
                          src={`/${prod.img}`}
                          alt=""
                          fill
                          sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 290px"
                          className="object-contain p-5 pb-10 drop-shadow-[0_10px_14px_rgba(43,26,14,0.18)] transition-transform duration-500 ease-out group-hover:scale-[1.06] md:p-7 md:pb-12"
                        />
                      ) : (
                        <Image
                          src={IMAGENES_CATEGORIAS[cat] || "/logo.png"}
                          alt=""
                          fill
                          sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 290px"
                          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                        />
                      )}
                      {/* La foto se funde en el blanco de la card, sin línea de corte */}
                      <div
                        aria-hidden="true"
                        className="absolute inset-0"
                        style={{
                          background:
                            "linear-gradient(to bottom, rgba(255,255,255,0) 40%, rgba(255,255,255,0.75) 75%, #fff 100%)",
                        }}
                      />
                    </div>
                    <div className="relative -mt-10 flex flex-1 flex-col px-4 pb-4 md:-mt-12 md:px-5 md:pb-5">
                      <span className="line-clamp-1 text-[0.7rem] font-medium uppercase tracking-[0.08em] text-[#8C7660]">
                        {nombreCategoria(cat)}
                      </span>
                      <span className="font-display mt-1 line-clamp-2 text-[1.05rem] font-extrabold leading-[1.15] tracking-[-0.01em] text-[#2B1A0E] md:text-xl">
                        {nombreVisible(prod.producto)}
                      </span>
                      <span className="mt-auto flex flex-col items-start gap-1.5 pt-4">
                        {variantes > 1 && (
                          <span className="text-xs font-medium text-[#8C7660]">
                            Desde · {variantes} tamaños
                          </span>
                        )}
                        {desde > 0 && (
                          <span className="inline-flex h-9 items-center rounded-full bg-[#2B1A0E] px-3.5 text-sm font-bold tabular-nums text-[#F7F2E8] md:h-10 md:px-4 md:text-base">
                            {formatPrecioCorto(desde)}
                          </span>
                        )}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* --- DETALLE DEL PRODUCTO --- */}
      <AnimatePresence>
        {productoActual && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#2B1A0E]/50 md:items-center md:p-6"
            onClick={() => setProductoSeleccionado(null)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="detalle-titulo"
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="scrollbar-hide relative flex max-h-[92svh] w-full max-w-lg flex-col overflow-y-auto rounded-t-[28px] bg-[#F7F2E8] text-[#2B1A0E] md:rounded-[28px]"
            >
              <div className="relative aspect-[16/9] w-full shrink-0 bg-[#EBE2D1]">
                {productoActual.img ? (
                  <Image
                    src={`/${productoActual.img}`}
                    alt={nombreVisible(productoActual.producto)}
                    fill
                    sizes="512px"
                    className="object-contain p-8 drop-shadow-[0_14px_20px_rgba(43,26,14,0.2)]"
                  />
                ) : (
                  <Image
                    src={IMAGENES_CATEGORIAS[normalizarCategoria(productoActual)] || "/logo.png"}
                    alt=""
                    fill
                    sizes="512px"
                    className="object-cover"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(to bottom, rgba(247,242,232,0) 50%, rgba(247,242,232,0.8) 85%, #F7F2E8 100%)",
                  }}
                />
                <button
                  type="button"
                  onClick={() => setProductoSeleccionado(null)}
                  aria-label="Cerrar"
                  className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#2B1A0E] transition-[scale] duration-150 ease-out active:scale-[0.94]"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-col gap-7 p-6 md:p-7">
                <div>
                  <p className="text-sm font-medium text-[#7A5A1C]">
                    {nombreCategoria(normalizarCategoria(productoActual))}
                    {tienda === "ALIMENTOS" &&
                      (tipoCatalogo === "MINORISTA" ? " · Por menor" : " · Bolsón por mayor")}
                  </p>
                  <h2
                    id="detalle-titulo"
                    className="font-display mt-1 text-balance text-[1.75rem] font-extrabold leading-[1.05] tracking-[-0.02em]"
                  >
                    {nombreVisible(productoActual.producto)}
                  </h2>
                </div>

                {productoActual.ingredientes && productoActual.ingredientes.length > 0 && (
                  <section aria-labelledby="detalle-contiene">
                    <h3 id="detalle-contiene" className="text-sm font-semibold">
                      Qué contiene
                    </h3>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {productoActual.ingredientes.map((ing) => (
                        <li
                          key={ing}
                          className="rounded-full bg-white px-3 py-1.5 text-sm capitalize"
                        >
                          {ing}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {productoActual.colores && productoActual.colores.length > 0 && (
                  <fieldset>
                    <legend className="text-sm font-semibold">Color</legend>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {productoActual.colores.map((color) => {
                        const activo = colorElegido === color;
                        return (
                          <button
                            key={color}
                            type="button"
                            aria-pressed={activo}
                            onClick={() => setColorElegido(color)}
                            className={`h-11 rounded-full px-4 text-sm font-medium capitalize transition-[background-color,color] duration-150 ease-out ${activo ? "bg-[#2B1A0E] text-[#F7F2E8]" : "bg-white hover:bg-[#EBE2D1]"}`}
                          >
                            {color.toLowerCase()}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                )}

                {productoActual.sabores && productoActual.sabores.length > 0 && (
                  <fieldset>
                    <legend className="text-sm font-semibold">Sabor</legend>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {productoActual.sabores.map((sabor) => {
                        const activo = saborElegido === sabor;
                        return (
                          <button
                            key={sabor}
                            type="button"
                            aria-pressed={activo}
                            onClick={() => setSaborElegido(sabor)}
                            className={`h-11 rounded-full px-4 text-sm font-medium capitalize transition-[background-color,color] duration-150 ease-out ${activo ? "bg-[#2B1A0E] text-[#F7F2E8]" : "bg-white hover:bg-[#EBE2D1]"}`}
                          >
                            {sabor}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                )}

                <fieldset>
                  <legend className="text-sm font-semibold">
                    {productoActual.presentaciones.length > 1
                      ? "Elegí el tamaño"
                      : "Tamaño y precio"}
                  </legend>
                  <div className="mt-3 flex flex-col gap-2">
                    {productoActual.presentaciones.map((pres, index) => {
                      const activa = presentacionElegida === index;
                      return (
                        <label
                          key={index}
                          className={`flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-2xl px-4 py-3 transition-[background-color,box-shadow] duration-150 ease-out ${activa ? "bg-white ring-2 ring-[#2B1A0E]" : "bg-white/60 hover:bg-white"}`}
                        >
                          <span className="flex items-center gap-3">
                            <input
                              type="radio"
                              name="presentacion"
                              checked={activa}
                              onChange={() => setPresentacionElegida(index)}
                              className="h-4 w-4 accent-[#2B1A0E]"
                            />
                            <span className="font-medium">{pres.detalle}</span>
                          </span>
                          <span className="font-semibold tabular-nums">
                            {pres.precio}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                <div className="sticky bottom-0 -mx-6 -mb-6 flex flex-col gap-3 bg-[#F7F2E8] px-6 pb-6 pt-3 md:-mx-7 md:-mb-7 md:px-7 md:pb-7">
                  <div className="flex items-center gap-3">
                    <div className="flex h-13 items-center rounded-full bg-white">
                      <button
                        type="button"
                        onClick={() => setCantidadElegida(Math.max(1, cantidadElegida - 1))}
                        aria-label="Restar uno"
                        className="flex h-13 w-12 items-center justify-center rounded-full disabled:opacity-30"
                        disabled={cantidadElegida <= 1}
                      >
                        <Minus className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <span className="w-8 text-center text-lg font-semibold tabular-nums" aria-live="polite">
                        {cantidadElegida}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCantidadElegida(cantidadElegida + 1)}
                        aria-label="Sumar uno"
                        className="flex h-13 w-12 items-center justify-center rounded-full"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={agregarAlCarrito}
                      className="flex h-13 flex-1 items-center justify-between gap-3 rounded-full bg-[#2B1A0E] px-6 font-semibold text-[#F7F2E8] transition-[background-color,scale] duration-150 ease-out hover:bg-[#4A2E17] active:scale-[0.98]"
                    >
                      <span>Sumar al bolso</span>
                      <span className="tabular-nums">{formatPrecio(totalElegido)}</span>
                    </button>
                  </div>
                  <a
                    href={`https://wa.me/5493704569418?text=${encodeURIComponent(`Hola! Necesito más información sobre el producto: ${nombreVisible(productoActual.producto)}`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-center text-sm text-[#4A3826] underline decoration-[#2B1A0E]/25 underline-offset-4 hover:text-[#2B1A0E]"
                  >
                    ¿Dudas con este producto? Preguntanos por WhatsApp
                  </a>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- BOTÓN FLOTANTE "FILTROS" (celular, al bajar) --- */}
      <AnimatePresence>
        {scrolled && !productoActual && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
            className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2 md:hidden"
          >
            <button
              type="button"
              onClick={() => setModalCategoriasAbierto(true)}
              aria-haspopup="dialog"
              className="inline-flex h-13 items-center gap-2 rounded-full bg-[#2B1A0E] px-6 text-sm font-semibold text-[#F7F2E8] shadow-[0_10px_30px_-8px_rgba(43,26,14,0.5)] active:scale-[0.97]"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              {categoriaSeleccionada === "TODOS"
                ? "Filtros"
                : nombreCategoria(categoriaSeleccionada)}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- HOJA DE CATEGORÍAS --- */}
      <AnimatePresence>
        {modalCategoriasAbierto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#2B1A0E]/50 md:items-center md:p-6"
            onClick={() => setModalCategoriasAbierto(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="filtros-titulo"
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="scrollbar-hide flex max-h-[85svh] w-full max-w-lg flex-col overflow-y-auto rounded-t-[28px] bg-[#F7F2E8] p-6 text-[#2B1A0E] md:rounded-[28px]"
            >
              <div className="flex items-center justify-between">
                <h2 id="filtros-titulo" className="font-display text-2xl font-extrabold tracking-[-0.02em]">
                  Categorías
                </h2>
                <button
                  type="button"
                  onClick={() => setModalCategoriasAbierto(false)}
                  aria-label="Cerrar"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-white"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <ul className="mt-5 flex flex-col gap-1.5">
                {filtros.filter((cat) => cantidadPorCategoria[cat]).map((cat) => {
                  const activa = categoriaSeleccionada === cat;
                  return (
                    <li key={cat}>
                      <button
                        type="button"
                        aria-pressed={activa}
                        onClick={() => {
                          elegirCategoria(cat);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className={`flex min-h-13 w-full items-center justify-between rounded-2xl px-4 text-left font-medium transition-[background-color,color] duration-150 ease-out ${activa ? "bg-[#2B1A0E] text-[#F7F2E8]" : "bg-white hover:bg-[#EBE2D1]"}`}
                      >
                        {nombreCategoria(cat)}
                        <span className={`tabular-nums ${activa ? "text-[#F2C02D]" : "text-[#8C7660]"}`}>
                          {cantidadPorCategoria[cat]}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- BOLSO --- */}
      <BotonPedido
        cantidad={carrito.reduce((acc, item) => acc + item.cantidad, 0)}
        onClick={() => setMostrarCarrito(true)}
      />

      <AnimatePresence>
        {mostrarCarrito && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[60] flex items-end justify-center bg-[#2B1A0E]/50"
            onClick={() => setMostrarCarrito(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="bolso-titulo"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", duration: 0.45, bounce: 0.12 }}
              drag="y"
              dragControls={arrastreBolso}
              dragListener={false}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0.05, bottom: 0.8 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 120 || info.velocity.y > 500)
                  setMostrarCarrito(false);
              }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[90svh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] bg-[#F7F2E8] text-[#2B1A0E] shadow-[0_-12px_40px_-12px_rgba(43,26,14,0.35)]"
            >
              <div
                onPointerDown={(e) => arrastreBolso.start(e)}
                className="cursor-grab touch-none pt-3 active:cursor-grabbing"
              >
                <div className="mx-auto h-1.5 w-10 rounded-full bg-[#2B1A0E]/20" aria-hidden="true" />
              </div>
              <div
                onPointerDown={(e) => arrastreBolso.start(e)}
                className="flex touch-none items-center justify-between px-6 pb-4 pt-3"
              >
                <h2 id="bolso-titulo" className="font-display text-2xl font-extrabold tracking-[-0.02em]">
                  Tu bolso
                </h2>
                <button
                  type="button"
                  onClick={() => setMostrarCarrito(false)}
                  aria-label="Cerrar bolso"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-white"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <div className="min-h-0 flex-grow space-y-3 overflow-y-auto overscroll-contain px-6 pb-6">
                {carrito.length === 0 ? (
                  <p className="mt-10 text-center text-[#4A3826]">
                    Tu bolso está vacío.
                  </p>
                ) : (
                  gruposBolso.map((grupo) => (
                    <section key={grupo.origen} aria-labelledby={`bolso-${grupo.origen}`} className="space-y-3 pt-2 first:pt-0">
                      <div className="flex items-baseline justify-between">
                        <h3 id={`bolso-${grupo.origen}`} className="font-display text-sm font-extrabold uppercase tracking-[0.08em]">
                          {grupo.titulo}
                        </h3>
                        <span className="text-sm text-[#4A3826] tabular-nums">
                          {formatPrecio(grupo.subtotal)}
                        </span>
                      </div>
                      {grupo.items.map((item) => (
                    <div key={item.id_carrito} className="rounded-2xl bg-white p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          {item.origen === "ALIMENTOS" && (
                            <p className="text-xs font-medium text-[#7A5A1C]">
                              {item.tipoVenta === "MAYORISTA" ? "Por mayor" : "Por menor"}
                            </p>
                          )}
                          <p className="font-display font-bold">{nombreVisible(item.producto)}</p>
                          <p className="mt-0.5 text-sm text-[#4A3826]">
                            {item.presentacionSeleccionada}
                            {item.saborSeleccionado && item.saborSeleccionado !== "Original" && (
                              <> · <span className="capitalize">{item.saborSeleccionado}</span></>
                            )}
                            {item.colorSeleccionado && (
                              <> · <span className="capitalize">{item.colorSeleccionado}</span></>
                            )}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => eliminarDelCarrito(item.id_carrito)}
                          aria-label={`Quitar ${item.producto} del bolso`}
                          className="-mr-2 -mt-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#8C7660] hover:bg-[#F7F2E8] hover:text-[#2B1A0E]"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="mt-3 flex items-baseline justify-between">
                        <span className="text-sm text-[#4A3826] tabular-nums">
                          {item.cantidad} × {formatPrecio(item.precioUnitario)}
                        </span>
                        <span className="font-semibold tabular-nums">
                          {formatPrecio(item.precioUnitario * item.cantidad)}
                        </span>
                      </div>
                    </div>
                      ))}
                    </section>
                  ))
                )}
              </div>
              <div className="bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
                <div className="mb-5 flex items-baseline justify-between">
                  <span className="text-sm font-medium text-[#4A3826]">Total</span>
                  <span className="font-display text-3xl font-extrabold tabular-nums">
                    {formatPrecio(totalCarrito)}
                  </span>
                </div>
                <label className="mb-5 block">
                  <span className="mb-2 block text-sm font-medium">
                    Tu nombre o el de tu negocio
                  </span>
                  <input
                    type="text"
                    value={nombreCliente}
                    onChange={(e) => setNombreCliente(e.target.value)}
                    placeholder="Ej: Kiosco Mauri"
                    autoComplete="name"
                    className="h-12 w-full rounded-xl bg-[#F7F2E8] px-4 text-base outline-none ring-1 ring-[#2B1A0E]/10 focus:ring-2 focus:ring-[#2B1A0E]"
                  />
                </label>
                <button
                  type="button"
                  onClick={armarPedidoWhatsApp}
                  disabled={carrito.length === 0}
                  className="h-13 w-full rounded-full bg-[#2B1A0E] font-semibold text-[#F7F2E8] transition-[background-color,scale] duration-150 ease-out hover:bg-[#4A2E17] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Enviar pedido por WhatsApp
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
    </MotionConfig>
  );
}
