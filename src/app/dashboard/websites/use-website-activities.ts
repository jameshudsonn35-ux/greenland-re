"use client";

import { useEffect, useState } from "react";

export type WebsiteActivity = {
  id: string;
  href: string;
  reference: string;
  title: string;
  subtitle: string;
  amountCents: number | null;
  currencyCode?: string;
  status: string;
  createdAt: string;
};

type WebsiteRequest = {
  id: string;
  reference: string;
  name: string;
  typeName: string;
  status: string;
  currencyCode: string;
  createdAt: string;
};

type WebsiteProjectOrder = {
  id: string;
  reference: string;
  title: string;
  subtitle: string;
  amountCents: number;
  status: string;
  createdAt: string;
};

export function useWebsiteActivities() {
  const [activities, setActivities] = useState<WebsiteActivity[]>([]);
  const [activitiesLoading, setActivitiesLoading] = useState(true);
  const [activityError, setActivityError] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const loadActivities = async () => {
      try {
        const [projectsResponse, requestsResponse] = await Promise.all([
          fetch("/api/service-orders?type=website_project", { signal: controller.signal }),
          fetch("/api/website-project-requests", { signal: controller.signal }),
        ]);
        if (!projectsResponse.ok || !requestsResponse.ok) {
          throw new Error("Could not load your website projects.");
        }

        const [projectsData, requestsData] = await Promise.all([
          projectsResponse.json(),
          requestsResponse.json(),
        ]);
        setIsAdmin(requestsData.isAdmin === true);
        const projectItems = (projectsData.orders as WebsiteProjectOrder[]).map((project) => ({
          id: project.id,
          href: `/dashboard/websites/projects/${project.reference}`,
          reference: project.reference,
          title: project.title,
          subtitle: project.subtitle || "Custom website project",
          amountCents: project.amountCents,
          status: project.status,
          createdAt: project.createdAt,
        }));
        const requestItems = (requestsData.requests as WebsiteRequest[]).map((request) => ({
          id: request.id,
          href: `/dashboard/websites/projects/${request.reference}`,
          reference: request.reference,
          title: request.name,
          subtitle: `${request.typeName} · Custom project request`,
          amountCents: null,
          currencyCode: request.currencyCode,
          status: request.status,
          createdAt: request.createdAt,
        }));
        if (controller.signal.aborted) return;
        setActivities(
          [...projectItems, ...requestItems].sort(
            (left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt)
          )
        );
        setActivityError(null);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setActivityError(error instanceof Error ? error.message : "Could not load your website projects.");
      } finally {
        if (!controller.signal.aborted) setActivitiesLoading(false);
      }
    };

    void loadActivities();
    return () => controller.abort();
  }, []);

  return { activities, activitiesLoading, activityError, isAdmin };
}
