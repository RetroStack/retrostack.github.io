import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToggleSwitch } from '../ToggleSwitch';

describe('ToggleSwitch', () => {
  // Rendering tests
  describe('rendering', () => {
    it('renders with role="switch"', () => {
      render(<ToggleSwitch checked={false} onChange={jest.fn()} />);
      expect(screen.getByRole('switch')).toBeInTheDocument();
    });

    it('renders as a button element', () => {
      render(<ToggleSwitch checked={false} onChange={jest.fn()} />);
      const toggle = screen.getByRole('switch');
      expect(toggle.tagName).toBe('BUTTON');
      expect(toggle).toHaveAttribute('type', 'button');
    });

    it('applies custom id when provided', () => {
      render(<ToggleSwitch checked={false} onChange={jest.fn()} id="my-toggle" />);
      expect(screen.getByRole('switch')).toHaveAttribute('id', 'my-toggle');
    });

    it('applies custom className', () => {
      render(<ToggleSwitch checked={false} onChange={jest.fn()} className="custom-class" />);
      expect(screen.getByRole('switch')).toHaveClass('custom-class');
    });
  });

  // Aria-checked state tests
  describe('aria-checked state', () => {
    it('has aria-checked="false" when unchecked', () => {
      render(<ToggleSwitch checked={false} onChange={jest.fn()} />);
      expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
    });

    it('has aria-checked="true" when checked', () => {
      render(<ToggleSwitch checked={true} onChange={jest.fn()} />);
      expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
    });
  });

  // Styling tests
  describe('styling', () => {
    it('applies pink styles when checked', () => {
      render(<ToggleSwitch checked={true} onChange={jest.fn()} />);
      const toggle = screen.getByRole('switch');
      expect(toggle).toHaveClass('bg-retro-pink');
      expect(toggle).toHaveClass('border-retro-pink');
    });

    it('applies purple styles when unchecked', () => {
      render(<ToggleSwitch checked={false} onChange={jest.fn()} />);
      const toggle = screen.getByRole('switch');
      expect(toggle).toHaveClass('bg-retro-purple/50');
      expect(toggle).toHaveClass('border-retro-purple');
    });

    it('applies opacity-50 and cursor-not-allowed when disabled', () => {
      render(<ToggleSwitch checked={false} onChange={jest.fn()} disabled />);
      const toggle = screen.getByRole('switch');
      expect(toggle).toHaveClass('opacity-50');
      expect(toggle).toHaveClass('cursor-not-allowed');
    });

    it('applies cursor-pointer when not disabled', () => {
      render(<ToggleSwitch checked={false} onChange={jest.fn()} />);
      expect(screen.getByRole('switch')).toHaveClass('cursor-pointer');
    });
  });

  // Interaction tests
  describe('interactions', () => {
    it('calls onChange with true when clicking unchecked toggle', async () => {
      const handleChange = jest.fn();
      render(<ToggleSwitch checked={false} onChange={handleChange} />);

      await userEvent.click(screen.getByRole('switch'));
      expect(handleChange).toHaveBeenCalledTimes(1);
      expect(handleChange).toHaveBeenCalledWith(true);
    });

    it('calls onChange with false when clicking checked toggle', async () => {
      const handleChange = jest.fn();
      render(<ToggleSwitch checked={true} onChange={handleChange} />);

      await userEvent.click(screen.getByRole('switch'));
      expect(handleChange).toHaveBeenCalledTimes(1);
      expect(handleChange).toHaveBeenCalledWith(false);
    });

    it('toggles correctly on multiple clicks', async () => {
      const handleChange = jest.fn();
      const { rerender } = render(<ToggleSwitch checked={false} onChange={handleChange} />);

      await userEvent.click(screen.getByRole('switch'));
      expect(handleChange).toHaveBeenLastCalledWith(true);

      // Simulate parent updating the checked state
      rerender(<ToggleSwitch checked={true} onChange={handleChange} />);

      await userEvent.click(screen.getByRole('switch'));
      expect(handleChange).toHaveBeenLastCalledWith(false);
      expect(handleChange).toHaveBeenCalledTimes(2);
    });
  });

  // Disabled state tests
  describe('disabled state', () => {
    it('can be disabled', () => {
      render(<ToggleSwitch checked={false} onChange={jest.fn()} disabled />);
      expect(screen.getByRole('switch')).toBeDisabled();
    });

    it('does not call onChange when disabled and clicked', async () => {
      const handleChange = jest.fn();
      render(<ToggleSwitch checked={false} onChange={handleChange} disabled />);

      await userEvent.click(screen.getByRole('switch'));
      expect(handleChange).not.toHaveBeenCalled();
    });

    it('does not call onChange when disabled is true and toggle is checked', async () => {
      const handleChange = jest.fn();
      render(<ToggleSwitch checked={true} onChange={handleChange} disabled />);

      await userEvent.click(screen.getByRole('switch'));
      expect(handleChange).not.toHaveBeenCalled();
    });

    it('is enabled by default', () => {
      render(<ToggleSwitch checked={false} onChange={jest.fn()} />);
      expect(screen.getByRole('switch')).not.toBeDisabled();
    });
  });

  // Keyboard accessibility tests
  describe('keyboard accessibility', () => {
    it('can be focused', async () => {
      render(<ToggleSwitch checked={false} onChange={jest.fn()} />);
      const toggle = screen.getByRole('switch');

      await userEvent.tab();
      expect(toggle).toHaveFocus();
    });

    it('can be toggled with Enter key', async () => {
      const handleChange = jest.fn();
      render(<ToggleSwitch checked={false} onChange={handleChange} />);

      await userEvent.tab();
      await userEvent.keyboard('{Enter}');
      expect(handleChange).toHaveBeenCalledWith(true);
    });

    it('can be toggled with Space key', async () => {
      const handleChange = jest.fn();
      render(<ToggleSwitch checked={false} onChange={handleChange} />);

      await userEvent.tab();
      await userEvent.keyboard(' ');
      expect(handleChange).toHaveBeenCalledWith(true);
    });

    it('cannot be focused when disabled', async () => {
      render(<ToggleSwitch checked={false} onChange={jest.fn()} disabled />);
      const toggle = screen.getByRole('switch');

      await userEvent.tab();
      expect(toggle).not.toHaveFocus();
    });
  });

  // Focus styling tests
  describe('focus styling', () => {
    it('has focus ring classes', () => {
      render(<ToggleSwitch checked={false} onChange={jest.fn()} />);
      const toggle = screen.getByRole('switch');
      expect(toggle).toHaveClass('focus:ring-2');
      expect(toggle).toHaveClass('focus:ring-retro-cyan');
    });
  });
});
