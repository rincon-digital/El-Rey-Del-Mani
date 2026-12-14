import { redirect } from "next/navigation";

// Descartables y librería ahora vive dentro del catálogo.
// Esta ruta queda para que los links viejos sigan andando.
export default function TiendaInsumosPage() {
  redirect("/catalogo?tienda=insumos");
}
