interface PagePlaceholderProps {
  name: string;
}

export function PagePlaceholder({ name }: PagePlaceholderProps) {
  return (
    <section className="flex min-h-screen items-center justify-center px-6 text-center">
      <h1 className="text-4xl text-foreground sm:text-5xl">{name}</h1>
    </section>
  );
}
