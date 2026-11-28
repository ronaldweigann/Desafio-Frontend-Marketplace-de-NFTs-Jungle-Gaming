import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute('/')({
    component: HomePage,
})

function HomePage() {
    return (
        <div className="p-8">
            <h1 className="text-3xl font-bold text-highlight">KURIO</h1>
            <button className="mt-4 bg-primary px-4 py-2 text-background">
                Explorar
            </button>
        </div>
    )
}