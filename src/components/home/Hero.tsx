export function Hero() {
  return (
    <section className="mx-auto flex max-w-300 flex-col items-center justify-between gap-8 px-4 pt-3 lg:flex-row lg:px-0">
      <div className="lg:pl-10">
        <p className="text-sm tracking-wide">Bem-vindo à Kurio</p>
        <h1 className="mt-4 text-3xl leading-tight font-bold uppercase lg:text-[43px] lg:leading-17.5">
          Seja dono do futuro
          <br />
          da arte digital
        </h1>
        <p className="mt-2 max-w-130 text-sm leading-6 text-sand">
          Descubra NFTs selecionados de criadores emergentes e consagrados. Colecione arte digital
          rara, apoie artistas e tenha uma parte da cultura da internet.
        </p>
        <a
          href="#catalogo"
          className="mt-6 inline-flex h-10 items-center rounded-sm bg-primary px-6 font-bold text-background uppercase"
        >
          Explorar
        </a>
      </div>
      <img
        src="/images/nfts/glasses-ape-800.webp"
        srcSet="/images/nfts/glasses-ape-400.webp 400w, /images/nfts/glasses-ape-800.webp 800w"
        sizes="(min-width: 1024px) 450px, 100vw"
        width={450}
        height={450}
        fetchPriority="high"
        alt="Macaco de óculos redondos e jaqueta verde, destaque da coleção"
        className="aspect-square w-full max-w-112.5 rounded-3xl object-cover"
      />
    </section>
  )
}