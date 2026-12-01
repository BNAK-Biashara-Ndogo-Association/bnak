import { fireEvent, render, screen, cleanup, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SavedRegistrationChoice } from "@/components/saved-registration-choice";

afterEach(cleanup);
describe("saved registration decisions", () => {
  it("does not resume or discard a draft without a user decision", () => {
    const onContinue = vi.fn(), onDiscard = vi.fn(), onSwitch = vi.fn();
    render(<SavedRegistrationChoice packageName="Micro Business" step={1} onContinue={onContinue} onDiscard={onDiscard} onSwitch={onSwitch} />);
    expect(onContinue).not.toHaveBeenCalled();
    expect(onDiscard).not.toHaveBeenCalled();
    expect(onSwitch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Continue saved registration" }));
    expect(onContinue).toHaveBeenCalledTimes(1);
    expect(onDiscard).not.toHaveBeenCalled();
  });
  it("uses one confirmation before discarding and going home", async () => {
    const onContinue = vi.fn(), onDiscard = vi.fn(), onSwitch = vi.fn();
    render(<SavedRegistrationChoice packageName="County Market Partner" onContinue={onContinue} onDiscard={onDiscard} onSwitch={onSwitch} />);
    fireEvent.click(screen.getByRole("button", { name: "Discard draft & go home" }));
    expect(screen.getAllByRole("alertdialog", { name: "Discard this draft?" })).toHaveLength(1);
    expect(onDiscard).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Keep draft" }));
    expect(onDiscard).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Discard draft & go home" }));
    fireEvent.click(screen.getByRole("button", { name: "Discard and go home" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(onDiscard).toHaveBeenCalledTimes(1);
    expect(onContinue).not.toHaveBeenCalled();
    expect(onSwitch).not.toHaveBeenCalled();
  });
  it("switches packages without invoking discard", () => {
    const onContinue = vi.fn(), onDiscard = vi.fn(), onSwitch = vi.fn();
    render(<SavedRegistrationChoice packageName="Farmers" onContinue={onContinue} onDiscard={onDiscard} onSwitch={onSwitch} />);
    fireEvent.click(screen.getByRole("button", { name: "Switch package" }));
    expect(onSwitch).toHaveBeenCalledTimes(1);
    expect(onDiscard).not.toHaveBeenCalled();
    expect(onContinue).not.toHaveBeenCalled();
  });
});