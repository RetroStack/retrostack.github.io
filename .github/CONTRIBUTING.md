# Contributing to RetroStack

Thank you for your interest in contributing to RetroStack! This guide covers everything you need to know about contributing character sets, ROM templates, code, and documentation.

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Contributing Character Sets](#contributing-character-sets)
- [Contributing ROM Templates](#contributing-rom-templates)
- [Contributing Code](#contributing-code)
- [Review Process](#review-process)

---

## Code of Conduct

Please be respectful and constructive in all interactions. We welcome contributors of all skill levels and backgrounds.

---

## Getting Started

### Prerequisites

- Node.js 24+ (see `.nvmrc`)
- npm
- Git

### Local Development

```bash
git clone https://github.com/RetroStack/retrostack.github.io.git
cd retrostack-web
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the site.

---

## Contributing Character Sets

### Overview

The Character ROM Editor includes a built-in library of authentic character ROMs from vintage computers. Community contributions help expand this library with more systems and locales.

### Requirements

1. **Authenticity**: Character sets should be accurate representations of historical ROMs
2. **Rights**: You must have the right to share the data (public domain, your own creation, or properly licensed)
3. **Quality**: Data must be verified and accurate

### How to Export Your Character Set

1. Open your character set in the [Character ROM Editor](https://retrostack.github.io/tools/character-rom-editor)
2. Select the character set in the Library
3. Use **Export** to get the character data
4. For JSON format, the data will be an array of byte arrays

### Data Format

Character sets follow this JSON structure:

```json
{
  "id": "unique-identifier",
  "name": "Display Name",
  "description": "Description of the character set",
  "source": "https://source-url-or-attribution",
  "width": 8,
  "height": 8,
  "length": 256,
  "manufacturer": "Hardware Manufacturer",
  "system": "Specific System",
  "chip": "ROM Chip ID",
  "locale": "English",
  "bitDirection": "msb",
  "bitPadding": "right",
  "version": 1,
  "data": [[byte1, byte2, ...], ...]
}
```

### Field Descriptions

| Field | Required | Description |
|-------|----------|-------------|
| `id` | Yes | Unique identifier (lowercase, hyphens, e.g., `apple-iie-enhanced`) |
| `name` | Yes | Human-readable display name |
| `description` | Yes | Brief description of the character set |
| `source` | Yes | Attribution URL or "Original" |
| `width` | Yes | Character width in pixels (1-16) |
| `height` | Yes | Character height in pixels (1-16) |
| `length` | Yes | Number of characters in the set |
| `manufacturer` | Yes | Hardware manufacturer name |
| `system` | Yes | Specific computer system |
| `chip` | Yes | ROM chip identifier |
| `locale` | Yes | Language/region (e.g., "English", "German") |
| `bitDirection` | Yes | `msb` (bit 7 = leftmost pixel) or `lsb` (bit 0 = leftmost pixel) |
| `bitPadding` | No | `left` or `right` (default: `right`) - for widths < 8 |
| `version` | Yes | Version number (start at 1) |
| `data` | Yes | Array of character byte arrays |

### Submission Process

1. **Test First**: Import your data into the Character ROM Editor to verify it renders correctly
2. **Submit Issue**: Use the [Character Set Submission](https://github.com/RetroStack/retrostack.github.io/issues/new?template=character-set-submission.yml) template
3. **Wait for Review**: Maintainers will review and test your submission
4. **PR Created**: If approved, a maintainer creates a PR adding your character set
5. **Merged**: Once merged, your character set appears in the next deployment

---

## Contributing ROM Templates

### Overview

ROM templates define the structure of binary ROM files, helping users understand and navigate ROM dumps in the Binary ROM Editor. Templates identify regions like headers, program code, character data, and more.

### Template Format

```json
{
  "id": "unique-template-id",
  "name": "Template Display Name",
  "description": "Description of this ROM format",
  "extensions": [".bin", ".rom"],
  "magic": {
    "offset": 0,
    "bytes": [78, 69, 83, 26]
  },
  "regions": [
    {
      "name": "Header",
      "type": "header",
      "offset": 0,
      "size": 16,
      "color": "#ff2a6d",
      "description": "File header"
    }
  ],
  "version": 1
}
```

### Field Descriptions

| Field | Required | Description |
|-------|----------|-------------|
| `id` | Yes | Unique identifier (lowercase, hyphens) |
| `name` | Yes | Human-readable display name |
| `description` | Yes | Description of the ROM format |
| `extensions` | Yes | Array of file extensions (e.g., `[".nes", ".bin"]`) |
| `magic` | No | Magic bytes for auto-detection |
| `magic.offset` | - | Byte offset where magic bytes are located |
| `magic.bytes` | - | Array of byte values to match |
| `regions` | Yes | Array of region definitions |
| `version` | Yes | Version number (start at 1) |

### Region Types

| Type | Color | Description |
|------|-------|-------------|
| `header` | Pink (#ff2a6d) | File header/metadata |
| `character-rom` | Cyan (#00f5ff) | Character ROM data |
| `program` | Violet (#9d4edd) | Executable code |
| `data` | Amber (#ffb800) | General data |
| `checksum` | Green (#22c55e) | Checksum/verification bytes |
| `padding` | Gray (#6b7280) | Unused/padding bytes |
| `unknown` | Gray (#4b5563) | Unknown purpose |
| `custom` | Pink (#ff2a6d) | User-defined |

### Submission Process

1. **Document Sources**: Have technical documentation for the format
2. **Test Template**: Verify against actual ROM files
3. **Submit Issue**: Use the [ROM Template Submission](https://github.com/RetroStack/retrostack.github.io/issues/new?template=rom-template-submission.yml) template
4. **Review & Merge**: Similar process to character sets

---

## Contributing Code

### Development Workflow

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Make your changes
4. Run validation: `npm run validate`
5. Commit with descriptive message
6. Push and open a Pull Request

### Code Standards

- Follow patterns in [CLAUDE.md](../CLAUDE.md)
- Use TypeScript with strict types
- No barrel files (import directly from source)
- Use `@/` path aliases
- Write tests for new functionality

### Testing Requirements

| Type | Coverage Target | Command |
|------|-----------------|---------|
| Unit Tests | >90% for pure functions | `npm run test` |
| Hook Tests | >80% | `npm run test` |
| E2E Tests | All user flows | `npm run test:e2e` |

### Validation

Before submitting a PR, ensure all checks pass:

```bash
npm run validate
```

This runs what CI runs, in CI's order, and then the two browser suites CI leaves out:

1. `npm run typecheck`
2. `npm run lint`
3. `npm run test:coverage` (the unit tests; the virtual file system has a coverage threshold)
4. `npm run import:corpus:check` (the committed datasheet artifacts agree with each other)
5. `npm run test:devices:report` (the logic devices that fail are the ones on the allowlist)
6. `npm run build` (the static export; stop a running `npm run dev` first)
7. `npm run test:e2e`
8. `npm run test:visual`

The visual suite compares against baselines recorded on macOS and only matches there. On Linux or Windows, run steps 1 to 7 and leave the last one out; a reviewer on macOS runs it.

---

## Review Process

### For Data Submissions (Character Sets/ROM Templates)

1. **Validation**: Maintainer imports data and verifies it works
2. **Metadata Check**: All fields reviewed for accuracy
3. **Rights Verification**: Confirm submission rights
4. **PR Creation**: Maintainer creates PR with the new data
5. **CI Checks**: Automated tests must pass
6. **Merge**: Added to `main` and deployed

### Review Checklist

- [ ] Data imports without errors
- [ ] Renders correctly in the editor
- [ ] Metadata is accurate and complete
- [ ] Source attribution is valid
- [ ] No duplicate entries
- [ ] ID follows naming convention

### For Code Contributions

1. **Automated Checks**: CI runs linting, type checking, and tests
2. **Code Review**: Maintainer reviews code quality and patterns
3. **Testing**: Manual verification if needed
4. **Merge**: Squash and merge to `main`

---

## Questions?

- [GitHub Discussions](https://github.com/RetroStack/retrostack.github.io/discussions) - General questions and community
- [Issues](https://github.com/RetroStack/retrostack.github.io/issues) - Bug reports and feature requests

Thank you for contributing to RetroStack!
