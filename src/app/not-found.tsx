import CtaButton from "@/components/CtaButton";

export default function NotFound() {
  return (
    <section className="container-x flex min-h-[80vh] flex-col justify-center pt-32">
      <p className="eyebrow mb-6">404</p>
      <h1 className="display text-7xl sm:text-9xl">
        This room <em className="spectrum-text">isn&apos;t built</em> yet.
      </h1>
      <div className="mt-12">
        <CtaButton href="/">Back to home</CtaButton>
      </div>
    </section>
  );
}
