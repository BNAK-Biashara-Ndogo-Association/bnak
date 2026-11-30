import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SavedRegistrationChoice } from "@/components/saved-registration-choice";

afterEach(cleanup);
describe("saved registration decisions", () => {
  it("does not resume or discard a draft without a user decision", () => {
    const onContinue = vi.fn(), onFresh = vi.fn(), onSwitch = vi.fn();
    render(<SavedRegistrationChoice packageName="Micro Business" step={1} onContinue={onContinue} onFresh={onFresh} onSwitch={onSwitch} />);
    expect(onContinue).not.toHaveBeenCalled();
    expect(onFresh).not.toHaveBeenCalled();
    expect(onSwitch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Continue saved registration" }));
    expect(onContinue).toHaveBeenCalledTimes(1);
    expect(onFresh).not.toHaveBeenCalled();
  });
  it("discards only through the explicit fresh-start decision", () => {
    const onContinue = vi.fn(), onFresh = vi.fn(), onSwitch = vi.fn();
    render(<SavedRegistrationChoice packageName="County Market Partner" onContinue={onContinue} onFresh={onFresh} onSwitch={onSwitch} />);
    fireEvent.click(screen.getByRole("button", { name: /Discard draft/ }));
    expect(onFresh).toHaveBeenCalledTimes(1);
    expect(onContinue).not.toHaveBeenCalled();
    expect(onSwitch).not.toHaveBeenCalled();
  });
  it("switches packages without invoking discard", () => {
    const onContinue = vi.fn(), onFresh = vi.fn(), onSwitch = vi.fn();
    render(<SavedRegistrationChoice packageName="Farmers" onContinue={onContinue} onFresh={onFresh} onSwitch={onSwitch} />);
    fireEvent.click(screen.getByRole("button", { name: "Switch package" }));
    expect(onSwitch).toHaveBeenCalledTimes(1);
    expect(onFresh).not.toHaveBeenCalled();
    expect(onContinue).not.toHaveBeenCalled();
  });
});