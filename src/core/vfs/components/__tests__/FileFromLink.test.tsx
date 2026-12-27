/**
 * The file a link from Files names: handed over once, and taken off the
 * address so that a reload does not ask for it again.
 */
import { render } from "@testing-library/react";
import { StrictMode } from "react";
import { navigation } from "@/core/lib/__tests__/moduleMocks";
import { FileFromLink } from "../FileFromLink";

jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/gal/"));

const at = (url: string) => {
  window.history.replaceState(null, "", url);
  navigation.searchParams = new URLSearchParams(window.location.search);
};

afterEach(() => at("/"));

describe("FileFromLink", () => {
  it("hands over the id the link names, and takes it off the address", () => {
    at("/tools/gal/?file=abc-123");
    const onFile = jest.fn();

    render(<FileFromLink onFile={onFile} />);

    expect(onFile).toHaveBeenCalledTimes(1);
    expect(onFile).toHaveBeenCalledWith("abc-123");
    expect(window.location.pathname + window.location.search).toBe("/tools/gal/");
  });

  it("leaves the rest of the address as it is", () => {
    at("/tools/gal/?debug=vfs&file=abc&tab=pin#top");

    render(<FileFromLink onFile={jest.fn()} />);

    expect(window.location.pathname + window.location.search + window.location.hash).toBe("/tools/gal/?debug=vfs&tab=pin#top");
  });

  it("asks for nothing, and changes nothing, on an address that names no file", () => {
    at("/tools/gal/?tab=pin");
    const onFile = jest.fn();

    render(<FileFromLink onFile={onFile} />);

    expect(onFile).not.toHaveBeenCalled();
    expect(window.location.search).toBe("?tab=pin");
  });

  it("makes the request once where React runs an effect twice", () => {
    at("/tools/gal/?file=abc");
    const onFile = jest.fn();

    render(
      <StrictMode>
        <FileFromLink onFile={onFile} />
      </StrictMode>,
    );

    expect(onFile).toHaveBeenCalledTimes(1);
  });

  it("reads the parameter the file type's link carries, when it is another", () => {
    at("/tools/x/?doc=xyz&file=not-this");
    const onFile = jest.fn();

    render(<FileFromLink onFile={onFile} param="doc" />);

    expect(onFile).toHaveBeenCalledWith("xyz");
    expect(window.location.search).toBe("?file=not-this");
  });

  it("renders nothing, and reads no address, outside the app's router", () => {
    at("/tools/gal/?file=abc");
    (navigation as { searchParams: URLSearchParams | null }).searchParams = null;
    const onFile = jest.fn();

    const { container } = render(<FileFromLink onFile={onFile} />);

    expect(container).toBeEmptyDOMElement();
    expect(onFile).not.toHaveBeenCalled();
  });
});
