import { useData } from "vike-react/useData";
import { VistaCliente } from "@/components/cliente/VistaCliente";
import type { Data } from "./+data";

export default function Page() {
  const { vista, token } = useData<Data>();
  return <VistaCliente vista={vista} token={token} />;
}
