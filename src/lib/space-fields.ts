// ---------------------------------------------------------------------------
// Camada cliente da portagem (substitui o @hatch/space-sdk/fields).
//
// No espaço, `actionFields<typeof Actions>()` era uma macro que gerava, a
// partir dos esquemas zod das ações, as props dos campos de formulário:
// FIELDS.addMaterial.name -> { name: "name", ... } para espalhar em inputs.
// Aqui o tipo é o mesmo (derivado dos esquemas) e o valor é um Proxy que
// devolve { name: "<nome do campo>" } para qualquer caminho de campo, o que
// é tudo que o código portado usa (spreads em <input>/<select>).
// ---------------------------------------------------------------------------
import type { z } from "zod";

type FieldProps = {
  name: string;
  required?: boolean;
  [key: string]: unknown;
};

type FieldsOf<T> =
  T extends (infer E)[]
    ? FieldsOf<E>
    : T extends string | number | boolean | null | undefined
      ? FieldProps
      : T extends object
        ? { [K in keyof T]: FieldsOf<T[K]> }
        : FieldProps;

export type ActionFields<TActions> = {
  [K in keyof TActions]: TActions[K] extends { request: infer R }
    ? R extends z.ZodTypeAny
      ? FieldsOf<z.infer<R>>
      : never
    : never;
};

function makeFieldsProxy(path: string[]): unknown {
  return new Proxy(
    {},
    {
      get(_target, prop) {
        if (typeof prop !== "string") return undefined;
        if (prop === "name") return path[path.length - 1] ?? "";
        return makeFieldsProxy([...path, prop]);
      },
      ownKeys() {
        return ["name"];
      },
      getOwnPropertyDescriptor(_target, prop) {
        if (prop === "name") {
          return {
            configurable: true,
            enumerable: true,
            value: path[path.length - 1] ?? "",
            writable: false,
          };
        }
        return undefined;
      },
    },
  );
}

export function actionFields<TActions>(): ActionFields<TActions> {
  return makeFieldsProxy([]) as ActionFields<TActions>;
}
