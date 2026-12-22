import csv
from pathlib import Path
import subprocess
import tempfile


def run(*args, expected=0):
    p = subprocess.run(["transfusion","run","--",*args],capture_output=True,text=True)
    assert p.returncode == expected, p
    return p.stderr if expected else p.stdout


def exercise(root):
    original = Path("examples/staff/lantern-draft.staff")
    edition = Path("examples/staff/lantern-waltz.staff")
    draft = original
    for stage, (count, part, before, after, choice, remaining) in enumerate([
        (5, "Air", "Eb4", "Eb5", 2, 3),
        (3, "Air", "F5", "Eb5", 1, 1),
        (1, "Keys", "Eb4", "F4", 1, 0),
    ]):
        why = run("check",draft,expected=2)
        assert f"{count} staff violations" in why
        report = root/f"stage-{stage}.csv"
        run("suggest",draft,report,"1")
        options = list(csv.DictReader(report.read_text().splitlines()))
        selected = options[choice-1]
        assert selected["part"]==part and selected["before"]==before and selected["after"]==after
        assert int(selected["remaining"])==remaining
        for row in options:
            lines = draft.read_text().splitlines(keepends=True)
            index = int(row["line"])-1
            offset = int(row["column"])-1
            tail = lines[index][offset:]
            text = tail.split()[0]
            assert row["before"] in text
            changed = text.replace(row["before"],row["after"],1)
            lines[index] = lines[index][:offset]+changed+tail[len(text):]
            expected = "".join(lines)
            target = root/f"stage-{stage}-{row['choice']}.staff"
            run("resolve",draft,target,"1",row["choice"])
            assert target.read_text()==expected
            left = int(row["remaining"])
            result = run("check",target,expected=2 if left else 0)
            assert left<count and (not left or f"{left} staff violations" in result)
        draft = root/f"stage-{stage}-{choice}.staff"
    assert draft.read_bytes()==edition.read_bytes()
    assert "notes 266, ticks 1728" in run("check",draft)
    for command in ["midi","musicxml","practice","sheet","render"]:
        target = root/f"draft.{command}"
        run(command,original,target,expected=2)
        assert not target.exists()


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as folder:
        exercise(Path(folder))
    print("Every workshop alternative reduced errors and three selections reproduced Lantern Waltz exactly")
