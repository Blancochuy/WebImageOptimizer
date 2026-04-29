export function Header() {
  return (
    <header className="mb-14 stagger flex flex-col items-center">
      <h1 className="text-balance text-4xl font-semibold tracking-[-0.04em] text-[var(--ink)] md:text-6xl">
        Optimizador de imágenes
      </h1>
      <p className="mt-4 max-w-[460px] text-balance text-center text-base leading-relaxed text-[var(--ink-secondary)]">
        Tus archivos se procesan localmente. <br className="hidden sm:block" /> 
        La tecnología más avanzada, sin que tus datos salgan de tu navegador.
      </p>
    </header>
  );
}
