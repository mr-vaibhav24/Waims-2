import { Button, Card, CardHeader, CardContent } from '@waims/ui';
import { BookOpen, Layers, ShieldCheck, Cpu } from 'lucide-react';

export default function HomePage() {
  return (
    <main className="max-w-5xl mx-auto px-6 py-12">
      <header className="mb-10 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold mb-4 border border-blue-200">
          <ShieldCheck className="w-3.5 h-3.5" />
          WAIMS 2.0 Monorepo Active
        </div>
        <h1 className="text-4xl font-extrabold tracking-tight text-gray-900 sm:text-5xl mb-4">
          World Academic Publishing & Book Launch Portal
        </h1>
        <p className="text-lg text-gray-600 max-w-2xl mx-auto">
          Multi-agent architecture powered by Next.js, Python FastAPI worker, Drizzle ORM, and shared packages.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
        <Card variant="solid">
          <CardHeader>
            <div className="flex items-center gap-2 font-semibold text-gray-900">
              <Layers className="w-4 h-4 text-blue-600" />
              Next.js Web
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600 mb-4">
              TypeScript Strict App Router with Tailwind CSS & shadcn-ready primitives.
            </p>
            <Button variant="secondary" size="sm">Explore Web</Button>
          </CardContent>
        </Card>

        <Card variant="solid">
          <CardHeader>
            <div className="flex items-center gap-2 font-semibold text-gray-900">
              <Cpu className="w-4 h-4 text-purple-600" />
              Python Worker
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600 mb-4">
              FastAPI service handling Qrate scoring, AI gateway, and document transformations.
            </p>
            <Button variant="secondary" size="sm">Worker Status</Button>
          </CardContent>
        </Card>

        <Card variant="solid">
          <CardHeader>
            <div className="flex items-center gap-2 font-semibold text-gray-900">
              <BookOpen className="w-4 h-4 text-emerald-600" />
              Shared Packages
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600 mb-4">
              Drizzle ORM schema, Zod validation models, and shared React UI components.
            </p>
            <Button variant="primary" size="sm">Packages Active</Button>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

