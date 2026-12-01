"use client";

import { useCallback, useEffect, useState } from "react";
import { useConvexAuth, useQuery } from "convex/react";
import {
  ChevronDown,
  ChevronLeft,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings2,
  TrendingUp,
} from "lucide-react";
import { api } from "../../convex/_generated/api";
import { EmptyState } from "@/components/flashcards-view";
import { LessonFlow } from "@/components/lesson-flow";
import { ListenView } from "@/components/listen-view";
import { AccountButton } from "@/components/account-button";
import { StudyPanel } from "@/components/study-panel";
import { SubjectOverview } from "@/components/subject-overview";
import { ExamDate } from "@/components/exam-date";
import { SubjectSearch, type SearchJump } from "@/components/subject-search";
import { ProgressHome } from "@/components/progress-home";
import { SubjectPicker } from "@/components/subject-picker";
import { SubjectSidebar } from "@/components/subject-sidebar";
import { UploadPanel } from "@/components/upload-panel";
import { Button } from "@/components/ui/button";
import { getListenPositions } from "@/lib/audiobook";
import { showAudiobooks } from "@/lib/features";
import {
  countBySubject,
  deleteDocument,
  deleteDocumentsInSubject,
  listLibrary,
  saveDocument,
} from "@/lib/library";
import {
  loadContent,
  loadDocument,
  loadProgress,
  onSaveError,
  content,
  readKey,
  reloadContent,
  writeKey,
  type ProgressMode,
} from "@/lib/storage";
import { deleteStudySets } from "@/lib/study";
import { checkStudyHealth } from "@/lib/study-api";
import {
  createSubject,
  deleteSubject,
  getActiveSubjectId,
  getChosenSubjects,
  listSubjects,
  renameSubject,
  setActiveSubjectId,
  setChosenSubjects,
  setExamDate,
} from "@/lib/subjects";
import { checkHealth } from "@/lib/tts-api";
import type {
  ExtractedDocument,
  DocumentMeta,
  LibraryItem,
  ListenPosition,
  StudySet,
  Subject,
} from "@/lib/types";

const WELCOMED_KEY = "learn-for-exam:welcomed:v1";

export default function HomePage() {
  const { isLoading: authLoading, isAuthenticated } = useConvexAuth();
  const me = useQuery(api.users.me);
  const isAdmin = me?.isAdmin === true;
  const [subjects, setSubjects] = useState<Subject[]>([]);
  // The subjects you picked for your menu; null until you have picked
  const [chosen, setChosen] = useState<string[] | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [library, setLibrary] = useState<DocumentMeta[]>([]);
  const [docCounts, setDocCounts] = useState<Record<string, number>>({});
  // The open document with its text, fetched when it is picked
  const [opened, setOpened] = useState<{ id: string; item: LibraryItem | null } | null>(null);
  const [openedVersion, setOpenedVersion] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Where a search result should open the lesson
  const [jump, setJump] = useState<SearchJump | null>(null);
  // Fremgang is the home page; new accounts land there with an introduction
  const [home, setHome] = useState(false);
  const [firstVisit, setFirstVisit] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // On wide screens the sidebar can be put away to give the text more room
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const [backendReady, setBackendReady] = useState<boolean | null>(null);
  const [claudeReady, setClaudeReady] = useState<boolean | null>(null);
  const [contentReady, setContentReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [progressMode, setProgressMode] = useState<ProgressMode | null>(null);
  const [positions, setPositions] = useState<Record<string, ListenPosition>>({});

  const refreshSubject = useCallback((id: string | null) => {
    setLibrary(id ? listLibrary(id) : []);
    setDocCounts(countBySubject());
    // Study sets and audiobooks may have changed, so the open document is fetched again
    setOpenedVersion((v) => v + 1);
    setPositions(getListenPositions());
  }, []);

  useEffect(() => onSaveError(setSaveError), []);

  // Content first, then your progress once we know whether you are signed in
  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    void Promise.all([loadContent(), loadProgress(isAuthenticated)])
      .then(([, loadedMode]) => {
        if (cancelled) return;
        const all = listSubjects();
        const picked = getChosenSubjects();
        const visible = picked ? all.filter((s) => picked.includes(s.id)) : all;
        const stored = getActiveSubjectId();
        const counts = countBySubject();
        const active =
          visible.find((s) => s.id === stored) ??
          visible.find((s) => counts[s.id]) ??
          visible[0] ??
          null;
        setProgressMode(loadedMode);
        setSubjects(all);
        setChosen(picked);
        // New accounts pick their subjects first
        if (isAuthenticated && picked === null && all.length > 0) setPickerOpen(true);
        if (isAuthenticated && !readKey<boolean>(WELCOMED_KEY, false)) {
          writeKey(WELCOMED_KEY, true);
          setHome(true);
          setFirstVisit(true);
        }
        setSubjectId(active?.id ?? null);
        refreshSubject(active?.id ?? null);
        setContentReady(true);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, [authLoading, isAuthenticated, refreshSubject]);

  // Piper and Claude only run on the admin's own machine
  useEffect(() => {
    if (!isAdmin) return;
    void checkHealth()
      .then((h) => setBackendReady(h.ready))
      .catch(() => setBackendReady(false));
    void checkStudyHealth()
      .then((h) => setClaudeReady(h.ready))
      .catch(() => setClaudeReady(false));
  }, [isAdmin]);


  const visibleSubjects = chosen ? subjects.filter((s) => chosen.includes(s.id)) : subjects;
  const subject = visibleSubjects.find((s) => s.id === subjectId) ?? null;
  const selected = library.find((x) => x.id === selectedId) ?? null;

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    loadDocument(selectedId)
      .then((item) => {
        if (!cancelled) setOpened({ id: selectedId, item });
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId, openedVersion]);

  // undefined while the text is on its way, null if it could not be found
  const selectedItem = opened && opened.id === selectedId ? opened.item : undefined;
  const selectedSet: StudySet | undefined = selectedId ? content.studySets[selectedId] : undefined;

  const switchSubject = (id: string) => {
    setHome(false);
    setActiveSubjectId(id);
    setSubjectId(id);
    setSelectedId(null);
    setJump(null);
    setShowUpload(false);
    refreshSubject(id);
  };

  const handleCreateSubject = (name: string) => {
    const created = createSubject(name);
    setSubjects(listSubjects());
    if (chosen) {
      const ids = [...chosen, created.id];
      setChosenSubjects(ids);
      setChosen(ids);
    }
    switchSubject(created.id);
  };

  const handleDeleteSubject = (id: string) => {
    deleteStudySets(deleteDocumentsInSubject(id));
    deleteSubject(id);
    const rest = listSubjects();
    setSubjects(rest);
    // With no subjects left the page stays empty until a new one is made
    if (rest[0]) switchSubject(rest[0].id);
    else {
      setSubjectId(null);
      setSelectedId(null);
      refreshSubject(null);
    }
  };

  const handleAudiobookPublished = () => {
    void reloadContent().then(() => refreshSubject(subjectId));
  };

  const handleNewDocument = (doc: ExtractedDocument, rate: number) => {
    if (!subjectId) return;
    const item = saveDocument(doc, rate, subjectId);
    refreshSubject(subjectId);
    setSelectedId(item.id);
    setShowUpload(false);
  };

  const handleDelete = (id: string) => {
    deleteDocument(id);
    deleteStudySets([id]);
    if (selectedId === id) setSelectedId(null);
    refreshSubject(subjectId);
  };

  const tools = subject?.tools ?? [];

  const saveChosen = (ids: string[]) => {
    setChosenSubjects(ids);
    setChosen(ids);
    setPickerOpen(false);
    if (!subjectId || !ids.includes(subjectId)) {
      const first = subjects.find((s) => ids.includes(s.id));
      if (first) switchSubject(first.id);
    }
  };

  return (
    <div className="relative isolate flex min-h-screen flex-col md:flex-row">
      <div className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_rgba(15,118,110,0.12),_transparent_55%),radial-gradient(ellipse_at_bottom_right,_rgba(30,64,175,0.08),_transparent_45%)]" />
      <div className="pointer-events-none fixed inset-0 -z-10 opacity-[0.35] [background-image:linear-gradient(to_right,rgb(15_23_42/0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgb(15_23_42/0.04)_1px,transparent_1px)] [background-size:28px_28px]" />

      <aside className={`border-b border-border/50 bg-background/70 px-4 py-4 backdrop-blur md:sticky md:top-0 md:flex md:h-screen md:w-72 md:flex-col md:shrink-0 md:overflow-y-auto md:border-r md:border-b-0 md:px-3 md:py-5 ${sidebarHidden ? "md:hidden" : ""}`}>
        <div className="flex items-start justify-between gap-3 px-2">
          <div className="min-w-0">
            <p className="font-[family-name:var(--font-brand)] text-2xl tracking-tight whitespace-nowrap text-foreground">
              Øv til eksamen
            </p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Lytt, repeter og test deg selv
            </p>
          </div>
          {/* On phones your picture and Ideer sit at the very top; the top bar has them on larger screens */}
          <div className="shrink-0 md:hidden">
            <AccountButton />
          </div>
        </div>
        {/* On phones the menu folds away so the content comes first */}
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
          aria-controls="emne-meny"
          className="mt-3 flex w-full items-center gap-2 rounded-md border border-border/70 bg-card/80 px-3 py-2.5 text-left text-sm md:hidden"
        >
          <Menu className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate">
            {home ? "Fremgang" : selected?.title ?? subject?.name ?? "Emner og dokumenter"}
          </span>
          <ChevronDown
            className={`size-4 shrink-0 text-muted-foreground transition-transform ${menuOpen ? "rotate-180" : ""}`}
          />
        </button>
        <div id="emne-meny" className={`mt-4 flex-col md:mt-8 md:flex md:flex-1 ${menuOpen ? "flex" : "hidden"}`}>
          <button
            type="button"
            onClick={() => {
              setHome(true);
              setMenuOpen(false);
              window.scrollTo({ top: 0 });
            }}
            aria-current={home ? "page" : undefined}
            className={`mb-5 flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left text-sm font-medium transition ${
              home ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
            }`}
          >
            <span className="flex size-6 items-center justify-center rounded-md bg-primary/10 text-primary">
              <TrendingUp className="size-3.5" />
            </span>
            Fremgang
          </button>
          <SubjectSidebar
            subjects={visibleSubjects}
            // On Fremgang no subject is open, so any subject takes you to it
            activeId={home ? null : subjectId}
            docCounts={docCounts}
            documents={library}
            selectedDocId={selectedId}
            positions={positions}
            canEdit={isAdmin}
            onSelect={switchSubject}
            onSelectDocument={(id) => {
              setHome(false);
              setSelectedId(id);
              setJump(null);
              setMenuOpen(false);
              window.scrollTo({ top: 0 });
              setPositions(getListenPositions());
            }}
            onCreate={handleCreateSubject}
            onRename={(id, name) => {
              renameSubject(id, name);
              setSubjects(listSubjects());
            }}
            onDelete={handleDeleteSubject}
            onEditSubjects={contentReady && subjects.length > 0 ? () => setPickerOpen(true) : undefined}
          />
        </div>
      </aside>
      {pickerOpen ? (
        <SubjectPicker
          open
          // Empty subjects are only worth choosing for the admin, who fills them
          subjects={isAdmin ? subjects : subjects.filter((s) => docCounts[s.id])}
          docCounts={docCounts}
          chosen={chosen}
          onSave={saveChosen}
          onClose={chosen === null && isAuthenticated ? undefined : () => setPickerOpen(false)}
        />
      ) : null}

      <div className="min-w-0 flex-1">
        {/* On phones the menu button above already names the subject, so the bar is left out */}
        <header className="hidden border-b border-border/50 bg-background/70 backdrop-blur md:block">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="hidden md:inline-flex"
                onClick={() => setSidebarHidden((v) => !v)}
                aria-label={sidebarHidden ? "Vis menyen" : "Skjul menyen"}
                title={sidebarHidden ? "Vis menyen" : "Skjul menyen"}
              >
                {sidebarHidden ? (
                  <PanelLeftOpen className="size-4" />
                ) : (
                  <PanelLeftClose className="size-4" />
                )}
              </Button>
              <h1 className="truncate font-[family-name:var(--font-reading)] text-xl leading-tight">
                {home ? "Fremgang" : subject?.name ?? ""}
              </h1>
            </div>
            <div className="hidden flex-wrap items-center gap-2 md:flex">
              <AccountButton />
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-5xl px-4 pt-3 sm:px-6">
          <main className="flex flex-col gap-6 py-6">
            {loadError ? (
              <p className="rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive" role="alert">
                Kunne ikke hente innholdet: {loadError}
              </p>
            ) : null}
            {saveError ? (
              <p className="flex items-start justify-between gap-3 rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive" role="alert">
                <span>Noe ble ikke lagret: {saveError}</span>
                <button type="button" className="underline" onClick={() => setSaveError(null)}>
                  Lukk
                </button>
              </p>
            ) : null}
            {contentReady && !isAuthenticated && !home ? (
              <p className="rounded-md border border-border/70 bg-card/70 px-4 py-3 text-sm text-muted-foreground">
                Logg inn med Google for å lagre fremgangen din på tvers av enheter. Uten
                innlogging huskes den bare i denne nettleseren.
              </p>
            ) : null}
            {contentReady && subjects.length === 0 && !isAdmin ? (
              <EmptyState text="Det er ikke lagt ut noe pensum ennå." />
            ) : null}
            {!home && subject && contentReady && library.length > 0 ? (
              <SubjectSearch
                key={subject.id}
                subjectId={subject.id}
                subjectName={subject.name}
                documents={library}
                onOpen={(next) => {
                  if (next.documentId !== selectedId) window.scrollTo({ top: 0 });
                  setSelectedId(next.documentId);
                  setJump(next);
                }}
              />
            ) : null}
            {home ? (
              contentReady ? (
                <ProgressHome firstVisit={firstVisit} />
              ) : null
            ) : selected && subject ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(null);
                    setJump(null);
                    setPositions(getListenPositions());
                  }}
                  className="-mb-2 flex items-center gap-1 self-start text-sm text-muted-foreground hover:text-foreground"
                >
                  <ChevronLeft className="size-4" />
                  Alt i {subject.name}
                </button>
                {selectedItem ? (
                  <LessonFlow
                    key={selectedItem.id}
                    item={selectedItem}
                    studySet={selectedSet}
                    tools={tools}
                    jump={jump?.documentId === selectedItem.id ? jump : null}
                  />
                ) : selectedItem === null ? (
                  <EmptyState text="Fant ikke teksten til dette dokumentet." />
                ) : (
                  <p className="text-sm text-muted-foreground">Laster …</p>
                )}
                {isAdmin && selectedItem ? (
                  <details className="group rounded-md border border-border/70 bg-card/70 shadow-sm">
                    <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2.5 text-sm font-medium text-muted-foreground [&::-webkit-details-marker]:hidden">
                      <Settings2 className="size-4" />
                      Administrer dokumentet
                      <ChevronDown className="ml-auto size-4 transition group-open:rotate-180" />
                    </summary>
                    <div className="flex flex-col gap-6 border-t border-border/60 p-4">
                      <StudyPanel
                        item={selectedItem}
                        subjectName={subject.name}
                        studySet={selectedSet}
                        claudeReady={claudeReady}
                        canEdit={isAdmin}
                        onDelete={() => handleDelete(selected.id)}
                        onStudySetChange={() => refreshSubject(subjectId)}
                      />
                      {showAudiobooks ? (
                        <ListenView
                          item={selectedItem}
                          isAdmin={isAdmin}
                          backendReady={backendReady}
                          onLibraryChange={handleAudiobookPublished}
                        />
                      ) : null}
                    </div>
                  </details>
                ) : null}
              </>
            ) : (
              <>
                {isAdmin && subjectId && (showUpload || (contentReady && library.length === 0)) ? (
                  <UploadPanel onDocument={handleNewDocument} />
                ) : null}
                {isAdmin && library.length > 0 && !showUpload ? (
                  <div className="flex justify-end">
                    <Button type="button" variant="outline" size="sm" onClick={() => setShowUpload(true)}>
                      <Plus className="size-3.5" />
                      Last opp pensum
                    </Button>
                  </div>
                ) : null}
                {subject && (subject.examDate || isAdmin) ? (
                  <div className="-mb-2 flex">
                    <ExamDate
                      key={subject.id}
                      date={subject.examDate}
                      canEdit={isAdmin}
                      onChange={(date) => {
                        setExamDate(subject.id, date);
                        setSubjects(listSubjects());
                      }}
                    />
                  </div>
                ) : null}
                {library.length > 0 ? (
                  <SubjectOverview
                    items={library}
                    withStudySet={new Set(library.filter((d) => d.topics?.length).map((d) => d.id))}
                    positions={positions}
                    onSelect={(id) => {
                      setSelectedId(id);
                      setJump(null);
                      window.scrollTo({ top: 0 });
                    }}
                  />
                ) : null}
              </>
            )}

            <p className="pb-4 text-center text-xs text-muted-foreground">
              {progressMode === "account"
                ? "Fremgangen din lagres på kontoen din."
                : "Fremgangen din lagres i denne nettleseren."}{" "}
              {showAudiobooks ? "Lydbøkene er laget med norsk tale (Piper)." : null}
            </p>
          </main>
        </div>
      </div>
    </div>
  );
}

