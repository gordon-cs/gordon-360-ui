export const POSTER_DIMENSIONS = { width: 1056, height: 1632 };
export const TV_SLIDE_DIMENSIONS = { width: 1920, height: 1080 };

type PosterImage = {
  ID: number;
  ImagePath: string;
};

type ImageDimensions = {
  width: number;
  height: number;
};

export const posterMatchesDimensions = (
  poster: PosterImage,
  dimensions: ImageDimensions,
): Promise<boolean> =>
  new Promise((resolve) => {
    const image = new Image();
    image.onload = () =>
      resolve(image.naturalWidth === dimensions.width && image.naturalHeight === dimensions.height);
    image.onerror = () => {
      console.error(`Unable to verify dimensions for poster ${poster.ID}.`);
      resolve(false);
    };
    image.src = poster.ImagePath;
  });

export const filterPostersByDimensions = async <T extends PosterImage>(
  posters: T[],
  dimensions: ImageDimensions,
): Promise<T[]> => {
  const matches = await Promise.all(
    posters.map((poster) => posterMatchesDimensions(poster, dimensions)),
  );

  return posters.filter((_, index) => matches[index]);
};
