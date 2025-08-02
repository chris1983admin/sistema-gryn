// Categorías válidas
export const categorias = ["bidon20L", "bidon10L", "sifonSoda", "cajonSoda"] as const;
export type Categoria = typeof categorias[number];

// Estructura general del formulario
export type FormValues = {
  [K in Categoria]: {
    [key: string]: number;
  };
};

// Campo válido: "bidon20L.sobranteLleno"
export type FieldName = `${Categoria}.${string}`;
