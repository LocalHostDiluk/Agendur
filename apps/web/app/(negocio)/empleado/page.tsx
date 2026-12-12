import { redirect } from "next/navigation";

// La vista del profesional vive ahora en /dashboard ("Mi día"); se conserva la ruta por enlaces viejos.
export default function EmpleadoPage() {
  redirect("/dashboard");
}
