def force_workbook_strings(workbook):
    """Exported patient/user text must never become an Excel formula."""
    for sheet in workbook.worksheets:
        for row in sheet.iter_rows():
            for cell in row:
                if isinstance(cell.value, str):
                    cell.data_type = "s"
