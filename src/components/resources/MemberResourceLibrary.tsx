"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, BookOpen, Download, ExternalLink, FileText, HeartHandshake, LockKeyhole } from "lucide-react";
import type { Resource } from "@/types";
import { Modal } from "@/components/ui/Modal";
import { PaperPin, PaperSurface } from "@/components/threads/ThreadPaper";
import styles from "@/components/threads/ThreadsCommunity.module.css";

const iconForCategory = {
  book: BookOpen,
  general: BookOpen,
  worksheet: BookOpen,
  audio: BookOpen,
  video: BookOpen,
  reading: BookOpen,
  support: HeartHandshake,
};

const categoryLabels: Record<Resource["category"], string> = {
  book: "Books",
  general: "General resources",
  reading: "Readings",
  worksheet: "Worksheets",
  support: "Support guides",
  audio: "Audio",
  video: "Video",
};

function fileExtension(url: string) {
  try {
    return new URL(url).pathname.split(".").pop()?.toLowerCase() ?? "";
  } catch {
    return url.split("?")[0].split(".").pop()?.toLowerCase() ?? "";
  }
}

export function MemberResourceLibrary({ resources, hasFullAccess }: { resources: Resource[]; hasFullAccess: boolean }) {
  const [selected, setSelected] = useState<Resource | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<"all" | "book" | "general">("all");
  const visibleResources = categoryFilter === "all" ? resources : resources.filter((resource) => resource.category === categoryFilter);
  const extension = useMemo(() => selected?.url ? fileExtension(selected.url) : "", [selected]);
  const officeUrl = selected?.url && ["doc", "docx", "ppt", "pptx", "xls", "xlsx"].includes(extension)
    ? `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(selected.url)}`
    : null;

  return <>
    <div className="mt-8 flex flex-wrap items-end border-b border-[#2e3d31]" role="tablist" aria-label="Resource categories">
      {(["all", "book", "general"] as const).map((category) => <button key={category} type="button" role="tab" aria-selected={categoryFilter === category} onClick={() => setCategoryFilter(category)} className={`relative -mb-px px-3 pb-3 pt-2 font-sans text-[16px] font-normal transition-colors ${categoryFilter === category ? "border border-b-[#f7f5ed] bg-[#f7f5ed] text-[#23392b]" : "border border-transparent text-[#536653] hover:text-[#23392b]"}`}>
        {category === "all" ? "Everything" : categoryLabels[category]}
        <span className="ml-2 font-sans text-xs text-[#a0a99a]">{category === "all" ? resources.length : resources.filter((resource) => resource.category === category).length}</span>
      </button>)}
    </div>
    <section className={`${styles.feed} mt-8`} aria-label="Member resources">
      {[...new Set(visibleResources.map((resource) => resource.category))].map((category) => <div key={category} className="mb-10 last:mb-0">
        <div className="mb-4 flex items-center gap-3"><h2 className="font-serif text-2xl font-semibold text-[#23392b]">{categoryLabels[category]}</h2>{category === "book" && !hasFullAccess ? <span className="inline-flex items-center gap-1 rounded-full bg-[#eee9dc] px-3 py-1 text-xs font-semibold text-[#7a6e58]"><LockKeyhole size={13} /> Full payment required</span> : null}</div>
      {visibleResources.filter((resource) => resource.category === category).map((resource, index) => {
        const Icon = iconForCategory[resource.category] ?? BookOpen;
        const locked = resource.category === "book" && !hasFullAccess;
        return <article key={resource.id} className={styles.conversation} data-decoration={index % 3}><PaperSurface seed={60 + index} warm={index === 1} /><PaperPin className={index % 2 ? styles.conversationPinRight : styles.conversationPinLeft} /><div className={styles.conversationContent}><div className={styles.conversationMeta}><span className={styles.topicBadge}>{categoryLabels[resource.category]}</span></div><h3><Icon className="mr-3 inline-block h-5 w-5 text-[#637d50]" />{resource.title}</h3>{resource.description ? <p className={styles.conversationBody}>{resource.description}</p> : null}{locked ? <p className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#7a6e58]"><LockKeyhole size={16} /> Available after full payment</p> : resource.url ? <div className="mt-5 flex flex-wrap items-center gap-3"><button type="button" onClick={() => setSelected(resource)} className={styles.greenButton}>Open resource <ArrowUpRight size={16} /></button>{resource.downloadUrl ? <a href={resource.downloadUrl} aria-label={`Download ${resource.title} PDF`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#315a3c] underline underline-offset-4" rel="noreferrer"><Download size={16} />Download PDF</a> : null}</div> : null}</div></article>;
      })}
      </div>)}
      {!visibleResources.length ? <article className={styles.conversation}><PaperSurface seed={60} warm /><div className={styles.conversationContent}><h3>No resources in this category.</h3><p className={styles.conversationBody}>Choose another category or check back shortly.</p></div></article> : null}
    </section>

    <Modal isOpen={Boolean(selected)} onClose={() => setSelected(null)} className="flex !h-[calc(100dvh-2rem)] !w-[calc(100vw-2rem)] !max-w-none flex-col overflow-hidden !p-0">
      <div className="flex items-center justify-between gap-4 border-b border-mist px-6 py-4 pr-16">
        <div className="min-w-0"><p className="truncate font-semibold text-text">{selected?.title}</p><p className="mt-1 text-xs capitalize text-muted">{selected?.category}</p></div>
        <div className="flex shrink-0 items-center gap-3">{selected?.downloadUrl ? <a href={selected.downloadUrl} aria-label={`Download ${selected.title} PDF`} rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-forest underline underline-offset-4"><Download size={13} />Download PDF</a> : null}{selected?.url ? <a href={selected.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-forest underline underline-offset-4">Open separately <ExternalLink size={13} /></a> : null}</div>
      </div>
      <div className="min-h-0 flex-1 bg-[#e9e6dc]">
        {selected?.url && extension === "pdf" ? <iframe title={selected.title} src={selected.url} className="h-full w-full border-0" /> : null}
        {selected?.url && officeUrl ? <iframe title={selected.title} src={officeUrl} className="h-full w-full border-0" /> : null}
        {selected?.url && !["pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx"].includes(extension) ? <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center"><FileText className="h-10 w-10 text-forest" /><p className="max-w-sm text-sm leading-6 text-muted">This document cannot be previewed in the browser.</p><a href={selected.url} target="_blank" rel="noopener noreferrer" className={styles.greenButton}>Open file <ExternalLink size={16} /></a></div> : null}
      </div>
    </Modal>
  </>;
}
