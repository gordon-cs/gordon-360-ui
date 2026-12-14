import HorizontalPosterCarousel from './HorizontalPosterCarousel';
import horizontalTestImage from 'views/Posters/images/How to Upload a TV Poster.png';
import horizontalTestImageThree from 'views/Posters/images/Horizontal-3.png';

// This route is a public, direct-link version of the poster carousel.
// It reuses the live poster feed but removes the normal app chrome so the posters can
// be viewed without logging in and without the regular site navigation around them.
const testPosters = [
  {
    ID: 'tv-slide-test-1',
    Title: 'Landscape TV Slide Test 1',
    ImagePath: horizontalTestImage,
  },
  {
    ID: 'tv-slide-test-3',
    Title: 'Landscape TV Slide Test 3',
    ImagePath: horizontalTestImageThree,
  },
];

// Use the live feed by default; switch to 'test' to preview the local TV slides.
const POSTER_SOURCE = 'live';

const HiddenPosters = () => {
  const postersOverride = POSTER_SOURCE === 'test' ? testPosters : undefined;
  return <HorizontalPosterCarousel postersOverride={postersOverride} />;
};

export default HiddenPosters;
