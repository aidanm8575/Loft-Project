import Planner from "@/components/Planner";

export default async function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Planner planId={id} />;
}
