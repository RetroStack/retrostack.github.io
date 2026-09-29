# Third-party notices

Material in this repository that comes from someone else, with its source and
its licence.

## KiCad as a reference

The KiCad Viewer (`src/tools/schematics/`) reimplements KiCad's file formats,
connectivity rules and drawing rules in TypeScript. KiCad's source code
(https://gitlab.com/kicad/code/kicad, GPL-3.0-or-later) served as the reference
for that behaviour, and kicad-cli produced the golden netlists the tests compare
against. No KiCad source files are included in this repository. The colours of
the "KiCad Default" themes are taken from KiCad's built-in theme values.

## Hosted designs

The bundles in `public/data/schematics/<id>/generated/` and the golden netlists
in `test-fixtures/schematics/kicad/goldens/` are derived from the RetroStack
repositories pinned in `scripts/schematics/projects.json`, which records each
one's licence. All are MIT licensed, © RetroStack LLC (Marcel Erz).

## KiCad default drawing sheet

`src/tools/schematics/lib/kicad/wks/defaultDrawingSheet.ts` holds the default
page layout from the KiCad templates library, copied unmodified; a test pins it
to the upstream file's SHA-256. The parsed sheet is also embedded in the
`project.json` of every bundle under `public/data/schematics/`.

- Source: https://gitlab.com/kicad/libraries/kicad-templates (commit
  3ed4538b0f965d821df63a5fffc4441e723cfe7f, `Worksheets/pagelayout_default.kicad_wks`)
- Authors: the KiCad library contributors
- Licence: CC-BY-SA 4.0 with the KiCad libraries exception
  (https://creativecommons.org/licenses/by-sa/4.0/legalcode), whose licence
  document is reproduced below as it ships with the library.

> **KiCad Libraries License**
>
> The KiCad libraries are licensed under the [Creative Commons CC-BY-SA 4.0 License](https://creativecommons.org/licenses/by-sa/4.0/legalcode), with the following exception:
>
> ---------
>
> _To the extent that the creation of electronic designs that use 'Licensed Material' can be considered to be 'Adapted Material', then the copyright holder waives article 3 of the license with respect to these designs and any generated files which use data provided as part of the 'Licensed Material'._
>
> ---------
>
> You can read more about KiCad library licensing [here](http://kicad.org/libraries/license).
>
> **What does this mean?**
>
> KiCad libraries are licensed in such a way to ensure free use of library data for commercial, closed, and non-commercial projects without restriction. KiCad does not wish to exert any control over designs produced using the library data, or force users to reveal proprietary information contained in their designs. Neither do we wish to force users to attribute the KiCad libraries _within their design_.
>
> Use of the library data in a project does not (by itself) require that the design or any files generated from the design are licensed under the CC-BY-SA 4.0 License. You are free to use the library data in your own projects without the obligation to share your project files under this or any other license agreement.
>
> However, if you wish to redistribute the KiCad libraries, or parts thereof (including in modified form) as a collection then the exception above does not apply. Redistributed library collections must be shared under the same license agreement. Under these circumstances, the libraries must also retain attribution information, including the license documents which are distributed with the library files.
>
> ----------------------
>
> **Warranty**
>
> The KiCad libraries are provided in the hope that they will be useful, but are provided without warranty of any kind, express or implied.
>
> The KiCad libraries are compiled by the KiCad community - if you find an error in the library data, please help the community and contribute a fix!
