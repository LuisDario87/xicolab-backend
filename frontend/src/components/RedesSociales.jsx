import facebook from "../assets/facebook.png";
import instagram from "../assets/instagram.png";
import tiktok from "../assets/tiktok.png";
import x from "../assets/x.png";

const redes = [
  { nombre: "Facebook", icono: facebook, url: "https://www.facebook.com/" },
  { nombre: "Instagram", icono: instagram, url: "https://www.instagram.com/" },
  { nombre: "TikTok", icono: tiktok, url: "https://www.tiktok.com/" },
  { nombre: "X", icono: x, url: "https://x.com/" },
];

function RedesSociales() {
  return (
    <ul className="social-icons">
      {redes.map((r) => (
        <li key={r.nombre}>
          <a href={r.url} target="_blank" rel="noreferrer" aria-label={`XplorA en ${r.nombre}`}>
            <img src={r.icono} alt="" />
          </a>
        </li>
      ))}
    </ul>
  );
}

export default RedesSociales;
