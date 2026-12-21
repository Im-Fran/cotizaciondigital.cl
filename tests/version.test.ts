import { describe, expect, it } from "vitest";
import { formatear, parsear, subir, sugerencias, ultima, validar } from "../scripts/version";

describe("versiones de tag", () => {
  it("interpreta tags de dev, de prod y descarta lo demás", () => {
    expect(parsear("0.0.5.dev")).toEqual({ mayor: 0, menor: 0, parche: 5, entorno: "dev" });
    expect(parsear("1.2.3")).toEqual({ mayor: 1, menor: 2, parche: 3, entorno: "prod" });
    for (const malo of ["v1.2.3", "1.2", "1.2.3.d", "1.2.3.dev2", "1.2.3-rc1", "latest", ""])
      expect(parsear(malo)).toBeNull();
    expect(formatear(parsear("10.0.7.dev")!)).toBe("10.0.7.dev");
  });

  it("toma la última versión del entorno comparando números, no texto", () => {
    const tags = ["0.0.9.dev", "0.0.10.dev", "0.1.0", "0.0.2", "basura"];
    expect(formatear(ultima(tags, "dev")!)).toBe("0.0.10.dev");
    expect(formatear(ultima(tags, "prod")!)).toBe("0.1.0");
    expect(ultima(["1.0.0"], "dev")).toBeNull();
  });

  it("sube mayor, menor y parche poniendo a cero lo de menor rango", () => {
    const base = parsear("0.0.5.dev")!;
    expect(formatear(subir(base, "parche", "dev"))).toBe("0.0.6.dev");
    expect(formatear(subir(base, "menor", "dev"))).toBe("0.1.0.dev");
    expect(formatear(subir(base, "mayor", "dev"))).toBe("1.0.0.dev");
    expect(formatear(subir(parsear("1.4.9")!, "menor", "prod"))).toBe("1.5.0");
    expect(formatear(subir(null, "parche", "prod"))).toBe("0.0.1");
  });

  it("sugiere primero el nivel elegido y luego los otros dos", () => {
    const base = parsear("0.0.5.dev");
    expect(sugerencias(base, "menor", "dev").map((s) => s.version)).toEqual([
      "0.1.0.dev",
      "0.0.6.dev",
      "1.0.0.dev",
    ]);
    expect(sugerencias(null, "parche", "dev")[0]!.version).toBe("0.0.1.dev");
  });

  it("valida una versión escrita a mano", () => {
    const hay = ["0.0.5.dev"];
    expect(validar("0.0.6.dev", "dev", hay)).toBeUndefined();
    expect(validar("0.0.6", "dev", hay)).toMatch(/\.dev/);
    expect(validar("0.0.6.dev", "prod", hay)).toMatch(/no lleva sufijo/);
    expect(validar("0.0.5.dev", "dev", hay)).toMatch(/ya existe/);
    expect(validar("hola", "dev", hay)).toMatch(/formato/);
  });
});
