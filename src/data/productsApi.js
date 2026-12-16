import { supabase } from "../lib/supabase";
import { SITE_ID } from "../lib/site";
import { optimizeImage } from "../lib/optimizeImage";
import { CATEGORIES, SIZES } from "./products";

// Convierte una fila de la tabla "products" a la forma que ya usan
// ProductCard/ProductImage/ProductoDetalle/CartContext (image, no image_url).
// "images" es la galeria completa (frente, dorso, etc.); "image" sigue
// existiendo como la foto de portada (la primera de la galeria) para no
// tener que tocar los componentes que solo muestran una foto (tarjetas,
// carrito).
function mapRow(row) {
  const images = Array.isArray(row.images) ? row.images : [];
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    price: Number(row.price),
    image: images[0] ?? row.image_url ?? null,
    images,
    pattern: row.pattern,
    stock: row.stock,
    active: row.active,
  };
}

// Paginas publicas: solo productos activos.
export async function fetchActiveProducts() {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("site_id", SITE_ID)
    .eq("active", true)
    .order("id", { ascending: true });
  if (error) throw error;
  return data.map(mapRow);
}

export async function fetchProductById(id) {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("site_id", SITE_ID)
    .eq("id", id)
    .eq("active", true)
    .maybeSingle();
  if (error) throw error;
  return data ? mapRow(data) : null;
}

// Panel de administracion: todos los productos, activos e inactivos.
export async function fetchAllProducts() {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("site_id", SITE_ID)
    .order("id", { ascending: true });
  if (error) throw error;
  return data.map(mapRow);
}

// Crea un producto nuevo en blanco (inactivo hasta que el admin lo complete
// y lo active) para que aparezca en la tabla listo para editar.
export async function createProduct() {
  const emptyStock = Object.fromEntries(SIZES.map((s) => [s, 0]));
  const { data, error } = await supabase
    .from("products")
    .insert({
      site_id: SITE_ID,
      name: "Producto nuevo",
      category: CATEGORIES[0],
      price: 0,
      pattern: "dots",
      stock: emptyStock,
      active: false,
    })
    .select()
    .single();
  if (error) throw error;
  return mapRow(data);
}

export async function updateProduct(id, fields) {
  const { error } = await supabase
    .from("products")
    .update(fields)
    .eq("site_id", SITE_ID)
    .eq("id", id);
  if (error) throw error;
}

export async function toggleActive(id, active) {
  await updateProduct(id, { active });
}

// Optimiza una foto nueva, la sube y la agrega al final de la galeria del
// producto (no reemplaza las que ya tenia). Devuelve tambien el peso final.
export async function addProductImage(id, file, currentImages = []) {
  const optimized = await optimizeImage(file);
  // "webp"; "jpg" desde iPhone; o el formato original si ya era mas liviano.
  const ext = optimized.type.split("/")[1].replace("jpeg", "jpg");
  const path = `${SITE_ID}/${id}-${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from("product-images")
    .upload(path, optimized, {
      upsert: false,
      contentType: optimized.type,
      cacheControl: "31536000",
    });
  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from("product-images").getPublicUrl(path);
  const images = [...currentImages, data.publicUrl];
  await updateProduct(id, { images });
  return { images, finalSize: optimized.size };
}

// Saca una foto puntual de la galeria del producto.
export async function removeProductImage(id, url, currentImages = []) {
  const images = currentImages.filter((u) => u !== url);
  await updateProduct(id, { images });
  return images;
}
