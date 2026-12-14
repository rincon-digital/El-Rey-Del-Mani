"use client";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { motion, MotionConfig, Variants, useReducedMotion } from "framer-motion";
import Snowfall from "react-snowfall";

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

const heroVariants: Variants = {
  oculto: {},
  visible: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } },
};

const heroItem: Variants = {
  oculto: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE_OUT } },
};

const heroRey: Variants = {
  oculto: { opacity: 0, y: 40 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", duration: 0.8, bounce: 0.2, delay: 0.15 },
  },
};

type Foto = { src: string; alt: string; recortada?: boolean };

// Cantidades reales de public/db (dic 2026). Actualizar si cambia el catálogo.
const TIENDAS: {
  titulo: string;
  href: string;
  detalle: string;
  texto: string;
  fotos: [Foto, Foto, Foto];
}[] = [
  {
    titulo: "Alimentos",
    href: "/catalogo",
    detalle: "202 por menor · 65 bolsones por mayor",
    texto:
      "Maní, frutos secos, condimentos, cereales, semillas, snacks y yuyos para el mate.",
    fotos: [
      { src: "/condimentos.jpg", alt: "Frascos de condimentos" },
      { src: "/carrusel/manis.jpeg", alt: "Potes de maní salado y sin sal" },
      { src: "/frutos-secos.jpg", alt: "Cuencos con frutos secos variados" },
    ],
  },
  {
    titulo: "Descartables y librería",
    href: "/catalogo?tienda=insumos",
    detalle: "39 productos",
    texto:
      "Potes, bolsas, cintas y bandejas para tu negocio, y útiles para la escuela y la oficina.",
    fotos: [
      { src: "/img/Libreria/Lapices-Colores.webp", alt: "Lápices de colores", recortada: true },
      { src: "/img/Descartables/Pote-Bisagra.webp", alt: "Potes plásticos con tapa", recortada: true },
      { src: "/img/Descartables/Cinta-Embalar.webp", alt: "Cinta de embalar", recortada: true },
    ],
  },
];

// Posición de cada foto: cerrada (rx, rr) y abierta en abanico (ox, or).
const PILA = [
  { rx: "-14px", rr: "-7deg", ox: "-1", or: "-11deg", z: 1 },
  { rx: "0px", rr: "1deg", ox: "0", or: "0deg", z: 3 },
  { rx: "14px", rr: "8deg", ox: "1", or: "11deg", z: 2 },
];

export default function Home() {
  const reducirMovimiento = useReducedMotion();
  return (
    <main className="font-ui relative flex min-h-screen w-full flex-col items-center overflow-x-hidden bg-[#F7F2E8] selection:bg-[#2B1A0E] selection:text-[#F2C230]">
      {!reducirMovimiento && (
        <Snowfall
          color="#FFFFFF"
          snowflakeCount={90}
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

        /* Pila de fotos: en celular queda abierta; con mouse se cierra y se abre al pasar. */
        .pila-foto {
          --abre: 68px;
          --x: calc(var(--ox) * var(--abre));
          --r: var(--or);
          translate: calc(-50% + var(--x)) -50%;
          rotate: var(--r);
          transition:
            translate 450ms cubic-bezier(0.23, 1, 0.32, 1) var(--delay, 0ms),
            rotate 450ms cubic-bezier(0.23, 1, 0.32, 1) var(--delay, 0ms);
        }
        @media (hover: hover) {
          .pila-foto { --x: var(--rx); --r: var(--rr); }
          .tienda:hover .pila-foto,
          .tienda:focus-visible .pila-foto { --x: calc(var(--ox) * var(--abre)); --r: var(--or); }
        }
        @media (min-width: 640px) {
          .pila-foto { --abre: 118px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .pila-foto { transition: none; }
        }
        .tienda-flecha { transition: translate 200ms cubic-bezier(0.23, 1, 0.32, 1); }
        @media (hover: hover) {
          .tienda:hover .tienda-flecha { translate: 6px 0; }
        }
      `}</style>

      <MotionConfig reducedMotion="user">
        {/* ── HERO: amarillo de la etiqueta con el Rey ── */}
        <section
          aria-labelledby="hero-titulo"
          className="relative w-full overflow-hidden bg-[#F2C02D] text-[#2B1A0E]"
        >
          <motion.div
            variants={heroVariants}
            initial="oculto"
            animate="visible"
            className="mx-auto grid w-full max-w-7xl grid-cols-1 items-end gap-6 px-6 pt-32 md:px-12 md:pt-36 lg:grid-cols-12 lg:gap-10"
          >
            <div className="pb-4 lg:col-span-7 lg:self-center lg:pb-24">
              <motion.h1
                id="hero-titulo"
                variants={heroItem}
                className="font-display font-extrabold leading-[0.98] tracking-[-0.035em]"
                style={{ fontSize: "clamp(2.25rem, 5vw, 4.5rem)" }}
              >
                <span className="block">Maní, frutos secos</span>
                <span className="block">y condimentos.</span>
              </motion.h1>

              <motion.p
                variants={heroItem}
                className="mt-8 max-w-[34rem] text-pretty text-lg leading-relaxed"
              >
                Distribuidora en Formosa. Más de 300 productos por unidad o en
                bolsones mayoristas, para tu casa o tu negocio.
              </motion.p>

              <motion.div
                variants={heroItem}
                className="mt-10 flex flex-col gap-3 sm:flex-row"
              >
                <Link
                  href="/catalogo"
                  className="inline-flex h-13 items-center justify-center rounded-full bg-[#2B1A0E] px-8 text-base font-semibold text-[#F7F2E8] transition-[background-color,scale] duration-150 ease-out hover:bg-[#4A2E17] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2B1A0E] active:scale-[0.97]"
                >
                  Ver alimentos
                </Link>
                <Link
                  href="/catalogo?tienda=insumos"
                  className="inline-flex h-13 items-center justify-center rounded-full bg-[#2B1A0E]/10 px-8 text-base font-semibold transition-[background-color,scale] duration-150 ease-out hover:bg-[#2B1A0E]/15 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2B1A0E] active:scale-[0.97]"
                >
                  Descartables y librería
                </Link>
              </motion.div>
            </div>

            <motion.div
              variants={heroRey}
              className="relative mx-auto aspect-[900/1333] w-full max-w-[260px] sm:max-w-[320px] lg:col-span-5 lg:max-w-[400px]"
            >
              <Image
                src="/Hero/rey-navidad.webp"
                alt="El Rey del Maní con bufanda y guantes de Navidad, saludando"
                fill
                priority
                sizes="(max-width: 640px) 260px, (max-width: 1024px) 320px, 400px"
                className="object-cover object-bottom"
              />
            </motion.div>
          </motion.div>
        </section>

        {/* ── LO QUE VENDE EL REY ── */}
        <section
          aria-labelledby="tiendas-titulo"
          className="w-full text-[#2B1A0E]"
        >
          <div className="mx-auto w-full max-w-7xl px-6 py-20 md:px-12 md:py-28">
            <h2
              id="tiendas-titulo"
              className="font-display text-balance font-extrabold leading-[1] tracking-[-0.03em]"
              style={{ fontSize: "clamp(2rem, 4.4vw, 3.6rem)" }}
            >
              Todo lo que vende el Rey.
            </h2>
            <p className="mt-5 max-w-[34rem] text-pretty text-lg leading-relaxed text-[#4A3826]">
              Elegí una tienda, armá tu pedido y mandalo por WhatsApp.
            </p>

            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2">
              {TIENDAS.map((tienda) => (
                <Link
                  key={tienda.href}
                  href={tienda.href}
                  className="tienda group flex flex-col rounded-[32px] bg-white p-7 transition-[scale] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2B1A0E] active:scale-[0.99] md:p-9"
                >
                  <h3
                    className="font-display flex items-center gap-3 font-extrabold leading-[1] tracking-[-0.03em]"
                    style={{ fontSize: "clamp(1.75rem, 3vw, 2.6rem)" }}
                  >
                    {tienda.titulo}
                    <ArrowRight
                      className="tienda-flecha h-[0.9em] w-[0.9em] shrink-0"
                      strokeWidth={2.75}
                      aria-hidden="true"
                    />
                  </h3>

                  <div className="relative my-8 h-[180px] sm:h-[210px]" aria-hidden="true">
                    {PILA.map((pos, i) => {
                      const foto = tienda.fotos[i];
                      return (
                        <div
                          key={foto.src}
                          className="pila-foto absolute left-1/2 top-1/2 size-[128px] rounded-[22px] bg-white p-1 shadow-[0_10px_30px_-8px_rgba(43,26,14,0.35)] sm:size-[160px]"
                          style={
                            {
                              "--rx": pos.rx,
                              "--rr": pos.rr,
                              "--ox": pos.ox,
                              "--or": pos.or,
                              "--delay": `${i * 30}ms`,
                              zIndex: pos.z,
                            } as React.CSSProperties
                          }
                        >
                          <div
                            className={`relative h-full w-full overflow-hidden rounded-[18px] ${foto.recortada ? "bg-[#F7F2E8]" : ""}`}
                          >
                            <Image
                              src={foto.src}
                              alt=""
                              fill
                              sizes="160px"
                              className={foto.recortada ? "object-contain p-3" : "object-cover"}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <p className="text-sm font-semibold tabular-nums text-[#7A5A1C]">
                    {tienda.detalle}
                  </p>
                  <p className="mt-2 max-w-[30rem] text-pretty text-base leading-relaxed">
                    {tienda.texto}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </MotionConfig>
    </main>
  );
}
