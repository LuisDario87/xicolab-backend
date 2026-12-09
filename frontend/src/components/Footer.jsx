import { Link } from "react-router-dom";
import logo from "../assets/logo-footer.png";
import RedesSociales from "./RedesSociales";

function Footer() {
  return (
    <footer className="footer">
      <div className="footer-content">
        <Link to="/" aria-label="XplorA, ir al inicio" className="footer-logo-enlace">
          <img src={logo} alt="XplorA" className="footer-logo" width={402} height={257} loading="lazy" />
        </Link>

        <div className="footer-col">
          <h2>Información</h2>
          <Link to="/privacidad">Aviso de Privacidad</Link>
        </div>

        <div className="footer-col centro">
          <h2>Nosotros</h2>
          <RedesSociales />
        </div>

        <div className="footer-col">
          <h2>
            <Link to="/login?registro=prestador" className="enlace-pie">Promueve tu negocio</Link>
          </h2>
          <p>
            Si eres un prestador de servicios turísticos, descubre cómo atraer más clientes y destacar en nuestra
            plataforma.
          </p>
        </div>
      </div>

      <div className="copyright">© 2026 XplorA | Todos los Derechos Reservados</div>
    </footer>
  );
}

export default Footer;
