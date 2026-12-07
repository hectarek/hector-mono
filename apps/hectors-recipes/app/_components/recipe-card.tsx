import { Bookmark, Clock, Users } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { ProduceTile, produceFor } from "@/app/_components/produce-tile";
import { RecipePicture } from "@/app/_components/recipe-picture";
import type { Recipe } from "@/src/entities/models/recipe.model";
import { videoThumbnail } from "@/src/entities/video-link";

export function RecipeCard({
  recipe,
  bookName,
  saved = false,
  grows = true,
}: {
  recipe: Recipe;
  // Which book it's in, when the grid mixes books (All recipes).
  bookName?: string;
  // This person saved it (D77): a filled bookmark on the picture, as beside the recipe's name.
  saved?: boolean;
  // Its picture grows into the recipe's (D89). Off for a second card of the same recipe on
  // the page, since two pictures can't share the name.
  grows?: boolean;
}) {
  // No photo: its video's thumbnail, which has no bars at this size.
  const photo =
    recipe.imageUrl ??
    (recipe.videoUrl ? videoThumbnail(recipe.videoUrl, "medium") : null);
  const picture = photo ? (
    // Unoptimized: photos come from any recipe site, served as they are (no remotePatterns,
    // no image-optimization quota).
    <Image
      src={photo}
      alt=""
      width={400}
      height={300}
      unoptimized
      className="bg-muted aspect-4/3 h-auto w-full object-cover"
    />
  ) : (
    <ProduceTile
      produce={produceFor(recipe.id)}
      className="font-heading aspect-4/3 items-end p-3 text-5xl leading-none"
    >
      {recipe.title.charAt(0).toUpperCase()}
    </ProduceTile>
  );

  return (
    <Link
      href={`/recipes/${recipe.id}`}
      transitionTypes={["go-deeper"]}
      className="bg-card text-card-foreground ring-border hover:bg-muted/50 relative flex h-full flex-col overflow-hidden rounded-xl ring-1 transition active:scale-98 motion-reduce:active:scale-100"
    >
      {saved && (
        <span
          role="img"
          aria-label="Saved"
          className="bg-background/90 text-foreground absolute top-2 right-2 flex size-7 items-center justify-center rounded-full"
        >
          <Bookmark className="size-3.5 fill-current" aria-hidden />
        </span>
      )}
      {grows ? (
        <RecipePicture recipeId={recipe.id}>{picture}</RecipePicture>
      ) : (
        picture
      )}

      <div className="flex min-w-0 flex-col gap-1 p-3">
        <span className="font-heading line-clamp-2 leading-snug">
          {recipe.title}
        </span>
        {bookName && (
          <span className="text-muted-foreground truncate text-sm">
            {bookName}
          </span>
        )}
        <span className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm">
          {recipe.timeMinutes !== null && (
            <span className="flex items-center gap-1">
              <Clock className="size-3.5" aria-hidden />
              {recipe.timeMinutes} min
            </span>
          )}
          {recipe.yieldServings !== null && (
            <span className="flex items-center gap-1">
              <Users className="size-3.5" aria-hidden />
              {recipe.yieldServings}
            </span>
          )}
          {recipe.timeMinutes === null &&
            recipe.yieldServings === null &&
            recipe.tags.length > 0 && (
              <span className="truncate">
                {recipe.tags.slice(0, 2).join(" · ")}
              </span>
            )}
        </span>
      </div>
    </Link>
  );
}
