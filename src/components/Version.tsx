export function Version() {
    return <p className="flex-none text-center text-sm text-muted-foreground">Klip-Klop v{process.env.NEXT_PUBLIC_APP_VERSION}</p>;
}
