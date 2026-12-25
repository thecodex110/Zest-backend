import { describe, expect, it } from "vitest";
import { PLAYBOOK_DEFINITIONS, getPlaybookBySlug } from "./definitions";

describe("vertical playbook definitions", () => {
  it("ships Real Estate, Coaching, and Interior B2B playbooks with concise single-bubble quick replies", () => {
    expect(PLAYBOOK_DEFINITIONS).toHaveLength(3);
    for (const pb of PLAYBOOK_DEFINITIONS) {
      expect(pb.stages.length).toBeGreaterThanOrEqual(5);
      expect(pb.tags.length).toBeGreaterThanOrEqual(4);
      expect(pb.quickReplies).toHaveLength(4);
      expect(pb.sampleLeads).toHaveLength(5);
      expect(pb.draftFlow.nodes.length).toBeGreaterThanOrEqual(1);
    }
    expect(getPlaybookBySlug("real-estate-closer")?.pipelineName).toBe("Real Estate Sales");
    expect(getPlaybookBySlug("coaching-admissions")?.pipelineName).toBe("Admissions Funnel");
    expect(getPlaybookBySlug("missing")).toBeUndefined();
  });
});
