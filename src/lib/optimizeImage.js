// Achica y convierte a WebP las fotos en el navegador, antes de subirlas, para
// no gastar el limite de trafico de Supabase con fotos originales de celular.
// Safari (iPhone) no sabe generar WebP: ahi se sube un JPG achicado.

const MAX_SIDE = 1200;
const QUALITY = 0.8;
const SMALL_FILE_BYTES = 250 * 1024;
const MAX_ORIGINAL_BYTES = 25 * 1024 * 1024;

// Formatos que cualquier navegador muestra: son los unicos que se pueden
// subir sin convertir cuando el original ya era liviano.
const WEB_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

// Error con un mensaje pensado para mostrarle al admin tal cual.
export class ImageError extends Error {}

export function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) {
    const mb = bytes / (1024 * 1024);
    return `${mb.toLocaleString("es-AR", { maximumFractionDigits: 1 })} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function canvasToBlob(canvas, type) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY));
}

async function shrink(file) {
  let bitmap;
  try {
    // "from-image" aplica la orientacion EXIF (fotos de celular).
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new ImageError(
      "No pudimos leer la foto: puede estar dañada o en un formato que este navegador no admite. Probá con un JPG o PNG."
    );
  }

  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));

    // Sin pintar fondo: el canvas arranca transparente y WebP lo conserva.
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const webp = await canvasToBlob(canvas, "image/webp");
    // Los navegadores que no saben generar WebP devuelven un PNG sin avisar.
    if (webp?.type === "image/webp") return webp;

    // JPG no admite transparencia: sin este fondo blanco quedaria negra.
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const jpeg = await canvasToBlob(canvas, "image/jpeg");
    if (jpeg?.type !== "image/jpeg") throw new Error("No se pudo generar la imagen");
    return jpeg;
  } catch {
    throw new ImageError(
      "Este navegador no pudo optimizar la foto, así que no se subió. Probá con otra foto o desde otro navegador actualizado."
    );
  } finally {
    bitmap.close();
  }
}

// Recibe el File original y devuelve el File listo para subir. Si algo falla
// lanza ImageError: nunca devuelve un original pesado.
export async function optimizeImage(file) {
  if (!file.type.startsWith("image/")) {
    throw new ImageError("Ese archivo no es una imagen. Elegí una foto JPG, PNG o WebP.");
  }
  if (file.size > MAX_ORIGINAL_BYTES) {
    throw new ImageError(
      `La foto pesa ${formatBytes(file.size)} y el máximo es ${formatBytes(MAX_ORIGINAL_BYTES)}. Elegí una más liviana.`
    );
  }

  const blob = await shrink(file);

  const originalIsBetter =
    file.size < SMALL_FILE_BYTES && blob.size >= file.size && WEB_TYPES.includes(file.type);
  if (originalIsBetter) return file;

  const baseName = file.name.replace(/\.[^.]+$/, "") || "foto";
  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  return new File([blob], `${baseName}.${ext}`, { type: blob.type });
}
