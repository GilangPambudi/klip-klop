"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Eye, EyeOff, Megaphone, Network, Power, Scissors, Settings2, ShieldBan, Upload, Users } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Version } from "@/components/Version";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ErrorDialog, type Failure } from "@/components/video-editor/ErrorDialog";
import type { Settings } from "@/lib/db/settings";
import { NUMBER_FIELDS, NUMBER_GROUPS } from "@/lib/setting-fields";
import type { YoutubeCookieStatus } from "@/lib/cookies";
import { AnnouncementsTab } from "@/components/config/AnnouncementsTab";
import { BlockedTab, type BlockedRow } from "@/components/config/BlockedTab";
import { ClipsTab } from "@/components/config/ClipsTab";
import { ProxiesTab, type ProxyRow } from "@/components/config/ProxiesTab";
import { Facts, fieldLabel, SaveRow, Section, type SaveState } from "@/components/config/Section";
import { StorageSection } from "@/components/config/StorageSection";
import { formatDate, send } from "@/components/config/send";
import { UsersTab, type UserRow } from "@/components/config/UsersTab";
import { YtdlpSection } from "@/components/config/YtdlpSection";
import { cn } from "@/lib/utils";
const HEIGHTS = ["max", "2160", "1440", "1080", "720", "480", "360"];
const THEMES = ["mono", "neon", "mono-light", "mono-dark", "neon-light", "neon-dark"];

const STORAGE_FIELDS = ["storage_url", "storage_token", "upload_max_mb", "share_default_lifetime"] as const;

const PANEL ="flex flex-col gap-3 pt-2 data-[state=inactive]:top-18 lg:data-[state=inactive]:top-14";

interface Maintenance {
    on: boolean;
    message: string;
}

function CookieSummary({ status }: { status: YoutubeCookieStatus }) {
    if (!status.configured) return <p className="text-sm">YT_DLP_COOKIES is not set in .env, so YouTube goes without cookies.</p>;
    if (!status.exists) return <p className="text-sm">No cookie file yet.</p>;
    const facts: [string, string][] = [
        ["Cookies", String(status.cookies)],
        ["Updated", formatDate(status.updatedAt!)],
    ];
    if (status.expiresAt) {
        facts.push([new Date(status.expiresAt) < new Date() ? "Login expired" : "Login expires", formatDate(status.expiresAt)]);
    }
    return <Facts facts={facts} />;
}

interface ConfigPanelProps {
    initialSettings: Settings;
    initialProxies: ProxyRow[];
    initialUsers: UserRow[];
    initialMaintenance: Maintenance;
    initialBlocked: BlockedRow[];
    initialYoutubeCookies: YoutubeCookieStatus;
    selfId: string;
}

export function ConfigPanel({ initialSettings, initialProxies, initialUsers, initialMaintenance, initialBlocked, initialYoutubeCookies, selfId }: ConfigPanelProps) {
    const [ytCookies, setYtCookies] = useState(initialYoutubeCookies);
    const [ytText, setYtText] = useState("");
    const [ytBusy, setYtBusy] = useState(false);
    const [maintenance, setMaintenance] = useState(initialMaintenance);
    const [maintenanceBusy, setMaintenanceBusy] = useState(false);
    const [askingMaintenance, setAskingMaintenance] = useState(false);
    const [proxies, setProxies] = useState(initialProxies);
    const [users, setUsers] = useState(initialUsers);
    const [blocked, setBlocked] = useState(initialBlocked);
    const [saved, setSaved] = useState<Settings>({
        ...initialSettings,
        default_height: initialSettings.default_height || "max",
        default_theme: initialSettings.default_theme || "mono",
        retention_hours: initialSettings.retention_hours || "24",
        share_default_lifetime: initialSettings.share_default_lifetime || "7d",
    });
    const [settings, setSettings] = useState(saved);
    const [showSession, setShowSession] = useState(false);
    const [saving, setSaving] = useState<string | null>(null);
    const [failure, setFailure] = useState<Failure | null>(null);

    const fail = (title: string, err: unknown) =>
        setFailure({ title, message: err instanceof Error ? err.message : String(err) });

    const set = (name: keyof Settings) => (value: string) => setSettings((s) => ({ ...s, [name]: value }));

    const pick = (from: Settings, names: readonly (keyof Settings)[]) =>
        Object.fromEntries(names.map((name) => [name, from[name]])) as Partial<Settings>;

    const saveSection = async (title: string, names: readonly (keyof Settings)[]) => {
        const changed = names.filter((name) => settings[name] !== saved[name]);
        setSaving(title);
        try {
            const stored = pick(await send<Settings>("/api/admin/settings", "PUT", pick(settings, changed)), changed);
            setSaved((s) => ({ ...s, ...stored }));
            setSettings((s) => ({ ...s, ...stored }));
            toast.success(`${title} saved`);
        } catch (err) {
            fail(`Could not save ${title}`, err);
        } finally {
            setSaving(null);
        }
    };

    const saveState = (title: string, names: readonly (keyof Settings)[]): SaveState => ({
        dirty: names.some((name) => settings[name] !== saved[name]),
        saving: saving === title,
        onSave: () => void saveSection(title, names),
    });

    const loadCookieFile = async (file: File | undefined) => {
        if (file) setYtText(await file.text());
    };

    const saveYoutubeCookies = async () => {
        setYtBusy(true);
        try {
            setYtCookies(await send<YoutubeCookieStatus>("/api/admin/youtube-cookies", "PUT", { text: ytText }));
            setYtText("");
            toast.success("YouTube cookies replaced");
        } catch (err) {
            fail("Could not save YouTube cookies", err);
        } finally {
            setYtBusy(false);
        }
    };

    const saveMaintenance = async (on: boolean) => {
        setMaintenanceBusy(true);
        try {
            setMaintenance(await send<Maintenance>("/api/admin/maintenance", "PUT", { on, message: maintenance.message }));
            toast.success(on ? "Maintenance is on" : "Maintenance is off");
        } catch (err) {
            fail("Could not change maintenance", err);
        } finally {
            setMaintenanceBusy(false);
        }
    };

    const reloadUsers = () =>
        send<UserRow[]>("/api/admin/users", "GET")
            .then(setUsers)
            .catch((err) => fail("Could not refresh the users", err));

    const tabs = [
        { value: "settings", label: "Settings", icon: Settings2 },
        { value: "proxies", label: "Proxies", icon: Network, count: proxies.length },
        { value: "users", label: "Users", icon: Users, count: users.length },
        { value: "clips", label: "Clips", icon: Scissors },
        { value: "news", label: "News", icon: Megaphone },
        { value: "blocked", label: "Blocked", icon: ShieldBan, count: blocked.length },
    ];

    return (
        <div className="flex flex-col gap-3">
            <ErrorDialog failure={failure} onClose={() => setFailure(null)} />

            <AlertDialog open={askingMaintenance} onOpenChange={setAskingMaintenance}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Turn on maintenance?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Visitors see a maintenance page, and every load, clip and download is refused until you turn it off. Admin accounts keep working.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction className={buttonVariants({ variant: "destructive" })} onClick={() => void saveMaintenance(true)}>
                            <Power /> Turn on
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <Card className="flex-none p-1">
                <CardContent className="p-3 lg:p-5 flex items-center gap-3">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                        <Logo />
                        <h3 className="font-bold text-base lg:text-lg">
                            <span className="max-sm:sr-only">Klip-Klop <span className="text-muted-foreground">/ </span></span>
                            <span className="sm:text-muted-foreground">Config</span>
                        </h3>
                    </div>
                    <Link href="/" className={buttonVariants({ variant: "outline", size: "sm" })}>
                        <ArrowLeft /> Editor
                    </Link>
                </CardContent>
            </Card>

            <Card className="p-3 max-lg:border-0 max-lg:p-0 max-lg:shadow-none lg:p-4">
                <Tabs defaultValue="settings">
                    <TabsList className="grid h-16 w-full grid-cols-6 lg:h-12">
                        {tabs.map(({ value, label, icon: Icon, count }) => (
                            <TabsTrigger key={value} value={value} className="min-w-0 flex-col gap-1 border-x-0 px-0 text-[0.6875rem] tracking-tighter sm:text-sm sm:tracking-normal lg:flex-row lg:gap-1.5">
                                <Icon className="size-5 lg:size-4" />
                                <span>
                                    {label}
                                    {count !== undefined && <span className="hidden lg:inline"> ({count})</span>}
                                </span>
                            </TabsTrigger>
                        ))}
                    </TabsList>

                    <TabsContent value="settings" data-tab-content className={PANEL}>
                        <Section
                            title="Maintenance"
                            hint="While it is on, visitors see a maintenance page and every load, clip and download is refused. Admin accounts keep working. Saves right away."
                            action={
                                <Switch
                                    checked={maintenance.on}
                                    disabled={maintenanceBusy}
                                    onCheckedChange={(on) => (on ? setAskingMaintenance(true) : void saveMaintenance(false))}
                                    aria-label="Maintenance on"
                                />
                            }
                        >
                            <div className="flex flex-col gap-1.5">
                                <Label htmlFor="maintenance-message" className={fieldLabel}>Message (empty = the default)</Label>
                                <Textarea
                                    id="maintenance-message"
                                    rows={2}
                                    maxLength={200}
                                    placeholder="Klip-Klop is being fixed right now. Check back in a little while."
                                    value={maintenance.message}
                                    onChange={(e) => setMaintenance((m) => ({ ...m, message: e.target.value }))}
                                />
                            </div>
                            <div className="flex justify-end">
                                <Button size="sm" className="max-sm:w-full" disabled={maintenanceBusy} onClick={() => void saveMaintenance(maintenance.on)}>
                                    Save message
                                </Button>
                            </div>
                        </Section>

                        <Section
                            title="YouTube cookies"
                            hint="When YouTube asks to sign in or the cookies expire, export a fresh cookies.txt (Netscape format) from a signed-in browser and upload or paste it here. Replaces the file right away."
                        >
                            <CookieSummary status={ytCookies} />
                            {ytCookies.configured && (
                                <>
                                    <Textarea
                                        aria-label="YouTube cookies.txt"
                                        rows={4}
                                        spellCheck={false}
                                        autoComplete="off"
                                        placeholder="Paste cookies.txt here"
                                        value={ytText}
                                        onChange={(e) => setYtText(e.target.value)}
                                        className="font-mono text-xs"
                                    />
                                    <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
                                        <label className={cn(buttonVariants({ variant: "outline", size: "sm" }), "cursor-pointer focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2")}>
                                            <Upload /> Choose .txt
                                            <input
                                                type="file"
                                                accept=".txt,text/plain"
                                                className="sr-only"
                                                onChange={(e) => {
                                                    void loadCookieFile(e.target.files?.[0]);
                                                    e.target.value = "";
                                                }}
                                            />
                                        </label>
                                        <Button size="sm" disabled={ytBusy || !ytText.trim()} onClick={() => void saveYoutubeCookies()}>
                                            {ytBusy ? "Saving..." : "Replace"}
                                        </Button>
                                    </div>
                                </>
                            )}
                        </Section>

                        <YtdlpSection onFail={fail} />

                        <Section title="General" hint="Defaults for the editor and how long finished clips stay on the server.">
                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                <div className="flex flex-col gap-1.5">
                                    <Label className={fieldLabel}>Default quality</Label>
                                    <Select value={settings.default_height} onValueChange={set("default_height")}>
                                        <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            {HEIGHTS.map((h) => (
                                                <SelectItem key={h} value={h}>{h === "max" ? "Highest available" : `${h}p`}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <Label className={fieldLabel}>Default theme</Label>
                                    <Select value={settings.default_theme} onValueChange={set("default_theme")}>
                                        <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            {THEMES.map((t) => (
                                                <SelectItem key={t} value={t}>{t.includes("-") ? t : `${t} (follow device)`}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <Label htmlFor="retention" className={fieldLabel}>Keep finished clips (hours)</Label>
                                    <Input id="retention" inputMode="decimal" value={settings.retention_hours} onChange={(e) => set("retention_hours")(e.target.value)} />
                                </div>
                            </div>
                            <SaveRow save={saveState("General", ["default_height", "default_theme", "retention_hours"])} />
                        </Section>

                        <Section title="Instagram" hint="The sessionid cookie of a signed-in Instagram account, so posts that need a login can load.">
                            <div className="flex flex-col gap-1.5">
                                <Label htmlFor="igsession" className={fieldLabel}>Instagram sessionid</Label>
                                <div className="flex gap-2">
                                    <Input
                                        id="igsession"
                                        type={showSession ? "text" : "password"}
                                        autoComplete="off"
                                        placeholder="Empty = logged out"
                                        value={settings.instagram_sessionid}
                                        onChange={(e) => set("instagram_sessionid")(e.target.value)}
                                    />
                                    <Button variant="outline" size="icon" className="flex-none" onClick={() => setShowSession((v) => !v)} aria-label={showSession ? "Hide" : "Show"}>
                                        {showSession ? <EyeOff /> : <Eye />}
                                    </Button>
                                </div>
                            </div>
                            <SaveRow save={saveState("Instagram", ["instagram_sessionid"])} />
                        </Section>

                        <StorageSection settings={settings} set={set} proxies={proxies} save={saveState("Storage", STORAGE_FIELDS)} />

                        {NUMBER_GROUPS.filter((group) => group.id !== "storage").map((group) => (
                            <Section key={group.id} title={group.title} hint={group.hint}>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    {NUMBER_FIELDS.filter((field) => field.group === group.id).map((field) => (
                                        <div key={field.name} className="flex flex-col justify-end gap-1.5">
                                            <Label htmlFor={field.name} className={fieldLabel}>{field.label}</Label>
                                            <Input id={field.name} inputMode="numeric" value={settings[field.name]} onChange={(e) => set(field.name)(e.target.value)} />
                                        </div>
                                    ))}
                                </div>
                                <SaveRow save={saveState(group.title, NUMBER_FIELDS.filter((field) => field.group === group.id).map((field) => field.name))} />
                            </Section>
                        ))}
                    </TabsContent>

                    <TabsContent value="proxies" data-tab-content className={PANEL}>
                        <ProxiesTab proxies={proxies} onChange={setProxies} onFail={fail} />
                    </TabsContent>

                    <TabsContent value="users" data-tab-content className={PANEL}>
                        <UsersTab users={users} selfId={selfId} onChange={setUsers} onFail={fail} />
                    </TabsContent>

                    <TabsContent value="clips" data-tab-content className={PANEL}>
                        <ClipsTab />
                    </TabsContent>

                    <TabsContent value="news" data-tab-content className={PANEL}>
                        <AnnouncementsTab users={users} onCredited={() => void reloadUsers()} onFail={fail} />
                    </TabsContent>

                    <TabsContent value="blocked" data-tab-content className={PANEL}>
                        <BlockedTab blocked={blocked} onChange={setBlocked} onFail={fail} />
                    </TabsContent>
                </Tabs>
            </Card>
            <Version />
        </div>
    );
}
