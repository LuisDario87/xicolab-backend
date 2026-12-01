import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Link, useLocation } from "react-router-dom";

import { PreferenciasProvider } from "./context/Preferencias";
import Header from "./components/Header";
import Footer from "./components/Footer";
import Home from "./pages/Home";
import Estados from "./pages/Estados";
import Puebla from "./pages/Puebla";
import Xicotepec from "./pages/Xicotepec";
import Categoria from "./pages/Categoria";
import Acerca from "./pages/Acerca";

function ScrollArriba() {
  const { pathname } = useLocation();
  useEffect(() => {
    // En subcategorías no saltamos arriba del todo, para no perder las pestañas
    if (!/\/destinos\/xicotepec\/[^/]+\/[^/]+/.test(pathname)) window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function NoEncontrado() {
  return (
    <div className="contenedor no-encontrado">
      <h1>Página no encontrada</h1>
      <Link to="/">Volver al inicio</Link>
    </div>
  );
}

function App() {
  return (
    <PreferenciasProvider>
      <BrowserRouter>
        <ScrollArriba />
        <Header />
        <main id="contenido" tabIndex={-1}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/estados" element={<Estados />} />
            <Route path="/estados/puebla" element={<Puebla />} />
            <Route path="/destinos/xicotepec" element={<Xicotepec />} />
            <Route path="/destinos/xicotepec/:categoria" element={<Categoria />} />
            <Route path="/destinos/xicotepec/:categoria/:sub" element={<Categoria />} />
            <Route path="/acerca" element={<Acerca />} />
            <Route path="*" element={<NoEncontrado />} />
          </Routes>
        </main>
        <Footer />
      </BrowserRouter>
    </PreferenciasProvider>
  );
}

export default App;
