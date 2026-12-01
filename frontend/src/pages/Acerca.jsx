import Hero from "../components/Hero";
import logo from "../assets/logo-footer.png";
import { heroes } from "../data/sitio";

const Icono = ({ d }) => (
  <svg viewBox="0 0 64 64" className="acerca-icono" aria-hidden="true">
    <path d={d} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const equipo = [
  "Ana Karen Aguilar Torres",
  "Gerardo Clemente Hernández",
  "Samuel Galindo Vaquier",
  "Luis Dario Mendoza Morales",
  "Mario Antonio Leyva Olivares",
];

function Acerca() {
  return (
    <>
      <Hero imagen={heroes.acerca} titulo="Acerca de XplorA" />

      <div className="contenedor acerca">
        <section className="acerca-fila">
          <img src={logo} alt="" className="acerca-logo" />
          <div>
            <h2>Nuestra Misión</h2>
            <p>
              XplorA es una Plataforma Digital Inclusiva desarrollada como Aplicación Web Progresiva (PWA). Nuestra misión
              es centralizar y democratizar el acceso a la información turística, cultural y gastronómica. Iniciamos
              nuestro recorrido en Xicotepec de Juárez, Puebla, integrando herramientas de accesibilidad que facilitan la
              consulta y la planificación de visitas para todos los usuarios, sin excepciones.
            </p>
          </div>
        </section>

        <section className="acerca-fila invertida">
          <Icono d="M32 8a16 16 0 0 0-9 29v7h18v-7a16 16 0 0 0-9-29zM24 50h16M26 56h12M24 26l6 6 11-11" />
          <div>
            <h2>El Problema que Resolvemos</h2>
            <p>
              Actualmente, la información turística digital presenta barreras de navegación para personas con
              discapacidad visual o auditiva, así como para adultos mayores. A esto se suma la baja visibilidad de
              destinos emergentes, lo que limita las oportunidades económicas de las comunidades locales. XplorA nace
              para eliminar estas brechas, garantizando que la riqueza cultural y los negocios locales sean accesibles
              para todos.
            </p>
          </div>
        </section>

        <section className="acerca-fila">
          <Icono d="M8 10l48 14-22 8-6 24z" />
          <div>
            <h2>Visión a Futuro</h2>
            <p>
              XplorA ha sido diseñada con una arquitectura escalable. Si bien nuestro punto de partida es Xicotepec de
              Juárez, nuestra visión a futuro es expandir la plataforma para integrar de manera progresiva los demás
              Pueblos Mágicos de Puebla, consolidando una red de turismo inclusivo a nivel estatal.
            </p>
          </div>
        </section>

        <section className="acerca-fila invertida">
          <Icono d="M32 30a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM16 52c0-9 7-16 16-16s16 7 16 16M12 30a6 6 0 1 0 0-12M52 30a6 6 0 1 0 0-12M4 50c0-6 3-10 8-12M60 50c0-6-3-10-8-12" />
          <div>
            <h2>Nuestro Equipo</h2>
            <p>
              Detrás de XplorA hay un equipo multidisciplinario comprometido con la innovación social y la tecnología
              accesible. Este proyecto es desarrollado por estudiantes de la Universidad Tecnológica de Xicotepec de
              Juárez, Puebla, México:
            </p>
            <ul className="equipo">
              {equipo.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </div>
        </section>

        <blockquote>
          “Nuestro origen académico nos impulsa a crear soluciones tecnológicas con un impacto real y positivo en nuestra
          comunidad.”
        </blockquote>
      </div>
    </>
  );
}

export default Acerca;
