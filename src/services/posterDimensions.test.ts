import {
  filterPostersByDimensions,
  POSTER_DIMENSIONS,
  TV_SLIDE_DIMENSIONS,
} from './posterDimensions';

describe('filterPostersByDimensions', () => {
  beforeEach(() => {
    jest.spyOn(window, 'Image').mockImplementation(() => {
      const image = document.createElement('img');
      Object.defineProperty(image, 'src', {
        set: (src: string) => {
          const dimensions =
            src === 'portrait'
              ? POSTER_DIMENSIONS
              : src === 'landscape'
                ? TV_SLIDE_DIMENSIONS
                : { width: 1056, height: 1631 };
          Object.defineProperty(image, 'naturalWidth', { value: dimensions.width });
          Object.defineProperty(image, 'naturalHeight', { value: dimensions.height });
          image.onload?.(new Event('load'));
        },
      });
      return image;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('keeps only images whose width and height exactly match the requested dimensions', async () => {
    const posters = [
      { ID: 1, ImagePath: 'portrait' },
      { ID: 2, ImagePath: 'landscape' },
      { ID: 3, ImagePath: 'almost-portrait' },
    ];

    await expect(filterPostersByDimensions(posters, POSTER_DIMENSIONS)).resolves.toEqual([
      posters[0],
    ]);
    await expect(filterPostersByDimensions(posters, TV_SLIDE_DIMENSIONS)).resolves.toEqual([
      posters[1],
    ]);
  });
});
