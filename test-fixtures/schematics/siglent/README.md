# Siglent CSV fixtures

- `sigfycsv-sds1104x-e.csv`: the header and first samples of a CSV exported by an SDS1104X-E, verbatim from the SigFyCSV README (https://github.com/MartinCowen/SigFyCSV, MIT, © 2020 Martin Cowen). Its header says 14,000 points; only the first 7 are included.
- `sample-interval-value.csv`: the other header style reported for SDS1000X-E firmware ("Sample Interval", "Vertical Units", "Source", "Second,Value", trailing commas, CRLF line ends and a byte-order mark). It is written by hand from those reports, with made-up samples, and is not a real export.

No real multi-channel export has been seen yet; the tests build one on the assumption that each displayed channel adds a column.
