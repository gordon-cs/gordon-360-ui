import { useEffect, useState } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, Keyboard, Pagination } from 'swiper/modules';
import { getCurrentPosters } from 'services/poster';
import { filterPostersByDimensions, TV_SLIDE_DIMENSIONS } from 'services/posterDimensions';
import 'swiper/css';
import 'swiper/css/pagination';
import './HorizontalPosterCarousel.scss';

const HorizontalPosterCarousel = ({ postersOverride }) => {
  const [posters, setPosters] = useState([]);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    const loadPosters = async () => {
      try {
        const currentPosters = postersOverride ?? (await getCurrentPosters());
        const tvSlides = await filterPostersByDimensions(currentPosters, TV_SLIDE_DIMENSIONS);
        if (active) {
          setPosters(tvSlides);
          setLoadError(false);
        }
      } catch (error) {
        console.error('Failed to load TV slides:', error);
        if (active) setLoadError(true);
      }
    };

    loadPosters();
    return () => {
      active = false;
    };
  }, [postersOverride]);

  if (loadError) {
    return <div className="horizontal-poster-message">Could not load posters.</div>;
  }

  if (posters.length === 0) {
    return <div className="horizontal-poster-message">No posters available.</div>;
  }

  return (
    <Swiper
      className="horizontal-poster-carousel"
      slidesPerView={1}
      centeredSlides
      loop={posters.length > 1}
      keyboard
      autoplay={{
        delay: 13000,
        disableOnInteraction: false,
        pauseOnMouseEnter: true,
      }}
      pagination={{ clickable: true }}
      modules={[Autoplay, Keyboard, Pagination]}
    >
      {posters.map((poster) => (
        <SwiperSlide key={poster.ID}>
          <img src={poster.ImagePath} alt={poster.Title || 'Campus TV slide'} />
        </SwiperSlide>
      ))}
    </Swiper>
  );
};

export default HorizontalPosterCarousel;
