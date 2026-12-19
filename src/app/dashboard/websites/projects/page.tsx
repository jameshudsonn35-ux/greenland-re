"use client";

import Link from "next/link";
import { CodeXml, FileText, ListChecks } from "lucide-react";
import { PageHero } from "@/components/dashboard/page-hero";
import { useWebsiteActivities } from "../use-website-activities";
import { WebsiteActivityList } from "../website-activity-list";

export default function WebsiteProjectsPage() {
  const { activities, activitiesLoading, activityError } = useWebsiteActivities();

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Greenland Studio"
        icon="list-checks"
        title="My website projects"
        description="Track your custom website requests and ready-made purchases here. Open any project to review its status, quotation, and conversation."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/dashboard/websites"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-extrabold text-white transition hover:bg-white/20"
            >
              <CodeXml className="size-4" /> Browse websites
            </Link>
            <Link
              href="/dashboard/websites/request"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-xs font-extrabold text-primary-deep transition hover:bg-white/90"
            >
              <FileText className="size-4" /> Request a custom build
            </Link>
          </div>
        }
      />

      <section aria-labelledby="website-project-activity">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="website-project-activity" className="flex items-center gap-2 text-base font-extrabold text-txt">
              <ListChecks className="size-5 text-primary" /> Projects and requests
            </h2>
            <p className="mt-1 text-xs text-muted">Your requests, quotes, and website orders in one place.</p>
          </div>
          {!activitiesLoading && !activityError && (
            <span className="rounded-full bg-surface-2 px-3 py-1.5 text-xs font-bold text-muted">
              {activities.length} {activities.length === 1 ? "project" : "projects"}
            </span>
          )}
        </div>
        <WebsiteActivityList
          activities={activities}
          loading={activitiesLoading}
          error={activityError}
        />
      </section>
    </div>
  );
}
