import { useEffect, useState } from 'react';
import leo from '../assets/mascote-leo.jpg';
import ju from '../assets/mascote-ju.jpg';
import tiago from '../assets/mascote-tiago.jpg';
import './MascotCard.css';

interface Mascot {
  src: string;
  name: string;
}

const MASCOTS: readonly Mascot[] = [
  { src: leo, name: 'Leo, programador' },
  { src: ju, name: 'Ju Asimov, expert em robótica' },
  { src: tiago, name: 'Tiago, o "cara" da inteligência artificial' },
];

const ROTATE_MS = 20_000;

export function MascotCard() {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setCurrent((i) => (i + 1) % MASCOTS.length), ROTATE_MS);
    return () => window.clearInterval(id);
  }, []);

  return (
    <figure className="mascot-card">
      {MASCOTS.map((mascot, index) => (
        <img
          key={mascot.src}
          className={`mascot-card__image${index === current ? ' mascot-card__image--visible' : ''}`}
          src={mascot.src}
          alt={index === current ? mascot.name : ''}
          aria-hidden={index !== current}
        />
      ))}
    </figure>
  );
}
