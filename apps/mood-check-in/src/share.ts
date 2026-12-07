// The share options. Each one runs only when the visitor presses its button, and nothing is
// sent anywhere else: the system share sheet, the clipboard and a download all stay on the
// device until the visitor chooses where the check-in goes.

const title = "My check-in";

export const canShare = () => typeof navigator.share === "function";

/** Opens the system share sheet: with the picture where the browser can share files. */
export async function share(
  image: File,
  text: string,
): Promise<"shared" | "cancelled"> {
  const withImage = { title, text, files: [image] };
  try {
    await navigator.share(
      navigator.canShare?.(withImage) ? withImage : { title, text },
    );
    return "shared";
  } catch (error) {
    // Closing the sheet rejects with AbortError: the visitor changed their mind.
    if (error instanceof DOMException && error.name === "AbortError") {
      return "cancelled";
    }
    throw error;
  }
}

export const copyText = (text: string) => navigator.clipboard.writeText(text);

export function saveImage(image: File): void {
  const url = URL.createObjectURL(image);
  const link = document.createElement("a");
  link.href = url;
  link.download = image.name;
  link.click();
  // Some browsers read the object URL after click() returns, so free it a little later.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
