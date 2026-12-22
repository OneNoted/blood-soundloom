import argparse
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

from build_player import document, package
from print_pdf import print_pdf


def produce(source, destination, scratch):
    destination.mkdir()
    score = destination / source.name
    shutil.copyfile(source, score)
    for command, ext in [("musicxml","musicxml"),("midi","mid"),("sheet","html"),("render","wav")]:
        subprocess.run(["transfusion","run","--",command,score,score.with_suffix("."+ext)],check=True)
    (destination / ("player.html" if score.stem == "play" else "play.html")).write_text(package(document(score)))
    print_pdf(scratch,score.with_suffix(".html"),score.with_suffix(".pdf"))
    parts = ET.parse(score.with_suffix(".musicxml")).findall("./part-list/score-part")
    for number, item in enumerate(parts, 1):
        name = item.findtext("part-name")
        page = scratch / f"part-{number}.html"
        subprocess.run(["transfusion","run","--","sheet",score,page,name],check=True)
        print_pdf(scratch,page,destination / f"{number:02d}-{name}.pdf")


def build(source, output, workshop):
    output.parent.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory(dir=output.parent.resolve()) as folder:
        scratch = Path(folder)
        destination = scratch / source.stem
        produce(source,destination,scratch)
        if workshop:
            shutil.copyfile(source.with_name("lantern-draft.staff"),destination / "lantern-draft.staff")
            shutil.copyfile("docs/workshop.md",destination / "workshop.md")
        bundle = scratch / "kit.zip"
        with zipfile.ZipFile(bundle,"w",compression=zipfile.ZIP_DEFLATED) as archive:
            for path in sorted(destination.iterdir()):
                archive.write(path,path.relative_to(scratch))
        bundle.replace(output)
    print(output)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Package a checked score for rehearsal.")
    parser.add_argument("score",type=Path,nargs="?",default=Path("examples/staff/lantern-waltz.staff"))
    args = parser.parse_args()
    if args.score.suffix != ".staff":
        parser.error("Choose a .staff score")
    build(args.score,Path("build") / (args.score.stem+".zip"),args.score==Path("examples/staff/lantern-waltz.staff"))
