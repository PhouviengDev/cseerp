import { CheckSquare } from 'lucide-react';

export function Header() {
  return (
    <header className="mb-8">
      <div className="flex items-center gap-3">
        <CheckSquare className="h-10 w-10 text-primary" />
        <h1 className="text-4xl font-bold text-foreground font-headline">TaskScribe</h1>
      </div>
      <p className="text-muted-foreground mt-2">
        A simple and elegant way to keep track of your tasks.
      </p>
    </header>
  );
}
