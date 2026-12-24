import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button } from '../Button';

describe('Button', () => {
  it('renders children correctly', () => {
    render(<Button>Click me</Button>);
    expect(screen.getByRole('button', { name: /click me/i })).toBeInTheDocument();
  });

  it('applies pink variant styles by default', () => {
    render(<Button>Default</Button>);
    const button = screen.getByRole('button');
    expect(button).toHaveClass('btn-neon-pink');
  });

  it('applies cyan variant styles', () => {
    render(<Button variant="cyan">Cyan</Button>);
    const button = screen.getByRole('button');
    expect(button).toHaveClass('btn-neon-cyan');
  });

  it('applies ghost variant styles', () => {
    render(<Button variant="ghost">Ghost</Button>);
    const button = screen.getByRole('button');
    expect(button).toHaveClass('bg-transparent');
  });

  it('applies size styles', () => {
    const { rerender } = render(<Button size="sm">Small</Button>);
    expect(screen.getByRole('button')).toHaveClass('px-3');

    rerender(<Button size="lg">Large</Button>);
    expect(screen.getByRole('button')).toHaveClass('px-6');
  });

  it('renders as link when href is provided', () => {
    render(<Button href="/test">Link Button</Button>);
    const link = screen.getByRole('link', { name: /link button/i });
    expect(link).toHaveAttribute('href', '/test');
  });

  /*
   * A Button with an href is drawn as a link, and the link took nothing but
   * the href and the classes: a name for a screen reader, a click handler, a
   * tooltip's title and a ref were all dropped without a word. The library
   * header gives its Add, Import and Export buttons an href and an onClick
   * together.
   */
  describe('as a link', () => {
    it('carries its accessible name and its click handler', async () => {
      const handleClick = jest.fn((event: { preventDefault(): void }) => event.preventDefault());
      render(
        <Button href="/tools/files" aria-label="Open Files" onClick={handleClick}>
          Files
        </Button>,
      );

      const link = screen.getByRole('link', { name: 'Open Files' });
      await userEvent.click(link);

      expect(link).toHaveAttribute('href', '/tools/files');
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it('carries what else it is given: a title, an id, a data attribute', () => {
      render(
        <Button href="/x" title="Go there" id="go" data-testid="go-link">
          Go
        </Button>,
      );

      const link = screen.getByTestId('go-link');
      expect(link.tagName).toBe('A');
      expect(link).toHaveAttribute('title', 'Go there');
      expect(link).toHaveAttribute('id', 'go');
    });

    it('hands its ref the link, as a button hands its ref the button', () => {
      const linkRef = createRef<HTMLButtonElement | HTMLAnchorElement>();
      const buttonRef = createRef<HTMLButtonElement | HTMLAnchorElement>();
      render(
        <>
          <Button ref={linkRef} href="/x">
            Link
          </Button>
          <Button ref={buttonRef}>Button</Button>
        </>,
      );

      expect(linkRef.current).toBe(screen.getByRole('link', { name: 'Link' }));
      expect(buttonRef.current).toBe(screen.getByRole('button', { name: 'Button' }));
    });

    it('takes a callback ref as well, and lets go of it on unmount', () => {
      const seen: (string | null)[] = [];
      const { unmount } = render(
        <Button ref={(node: HTMLElement | null) => void seen.push(node ? node.tagName : null)} href="/x">
          Link
        </Button>,
      );
      unmount();

      expect(seen).toEqual(['A', null]);
    });

    it('keeps the look of a button, with its variant, size and own classes', () => {
      render(
        <Button href="/x" variant="cyan" size="sm" className="flex-1">
          Styled
        </Button>,
      );

      const link = screen.getByRole('link', { name: 'Styled' });
      expect(link).toHaveClass('btn-neon-cyan', 'px-3', 'flex-1');
      // Its own props are not written onto the element.
      expect(link).not.toHaveAttribute('variant');
      expect(link).not.toHaveAttribute('size');
    });
  });

  it('handles click events', async () => {
    const handleClick = jest.fn();
    render(<Button onClick={handleClick}>Clickable</Button>);

    await userEvent.click(screen.getByRole('button'));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('can be disabled', () => {
    render(<Button disabled>Disabled</Button>);
    expect(screen.getByRole('button')).toBeDisabled();
  });
});
