// From the repository root on macOS: swift _tools/social.swift
// Typeset the bilingual link cards using the site's existing portrait.
import AppKit

let root = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
let photo = NSImage(contentsOf: root.appendingPathComponent("assets/images/matt-bennett.jpg"))!
let ink = NSColor(srgbRed: 24/255, green: 59/255, blue: 51/255, alpha: 1)
let paper = NSColor(srgbRed: 250/255, green: 248/255, blue: 241/255, alpha: 1)
let clay = NSColor(srgbRed: 173/255, green: 72/255, blue: 42/255, alpha: 1)
let peach = NSColor(srgbRed: 1, green: 184/255, blue: 142/255, alpha: 1)

func card(_ name: String, _ label: String, _ lines: [String], _ size: CGFloat, dark: Bool = false) throws {
    if CommandLine.arguments.count > 1 && !CommandLine.arguments.dropFirst().contains(name) { return }
    let canvas = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: 1200, pixelsHigh: 630,
        bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
        colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState()
    defer { NSGraphicsContext.restoreGraphicsState() }
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: canvas)
    let bg = dark ? ink : paper
    let fg = dark ? paper : ink
    let accent = dark ? peach : clay
    bg.setFill()
    NSRect(x: 0, y: 0, width: 1200, height: 630).fill()
    let frame = NSRect(x: 740, y: 52, width: 408, height: 526)
    NSGraphicsContext.saveGraphicsState()
    NSBezierPath(roundedRect: frame, xRadius: 26, yRadius: 26).addClip()
    let w = photo.size.height * frame.width / frame.height
    photo.draw(in: frame, from: NSRect(x: photo.size.width * 0.36 - w / 2,
        y: 0, width: w, height: photo.size.height), operation: .copy, fraction: 1)
    NSGraphicsContext.restoreGraphicsState()

    func text(_ string: String, _ font: String, _ points: CGFloat, _ color: NSColor,
              _ x: CGFloat, _ center: CGFloat, tracking: CGFloat = 0) {
        let attr: [NSAttributedString.Key: Any] = [.font: NSFont(name: font, size: points)!,
                                                    .foregroundColor: color, .kern: tracking]
        let title = NSMutableAttributedString(string: string, attributes: attr)
        if string.hasSuffix("Matt.") {
            let range = (string as NSString).range(of: "Matt.")
            title.addAttributes([.font: NSFont(name: "Georgia-Italic", size: points)!,
                                 .foregroundColor: clay], range: range)
        }
        let bounds = title.size()
        precondition(x + bounds.width <= 710, "Line too wide: " + string)
        title.draw(at: NSPoint(x: x, y: center - bounds.height / 2))
    }
    fg.setFill()
    NSBezierPath(ovalIn: NSRect(x: 64, y: 493, width: 72, height: 72)).fill()
    text("MB", "Georgia-Bold", 24, bg, 78, 529, tracking: -1)
    text("Matt Bennett", "Georgia-Bold", 39, fg, 155, 530, tracking: -1.3)
    let step = size * 1.12
    let top = 287 + CGFloat(lines.count - 1) * step / 2
    let tagY = top + size * 0.57 + 37
    accent.setFill()
    NSRect(x: 66, y: tagY - 2, width: 54, height: 4).fill()
    text(label, "HelveticaNeue-Bold", 21, accent, 138, tagY, tracking: 2.3)
    for (i, line) in lines.enumerated() {
        let emphasis = line.hasPrefix("*")
        text(emphasis ? String(line.dropFirst()) : line, emphasis ? "Georgia-Italic" : "Georgia",
             size, emphasis ? accent : fg, 62, top - CGFloat(i) * step, tracking: -size * 0.043)
    }
    text("mattbennett.ca" + (name.hasSuffix("-fr") ? "/fr" : ""), "HelveticaNeue-Medium", 27, fg, 67, 82)
    let data = canvas.representation(using: .jpeg, properties: [.compressionFactor: 0.90])!
    try data.write(to: root.appendingPathComponent("assets/images/social/" + name + ".jpg"))
}

try card("matt-bennett", "ENGLISH  /  FRANÇAIS", ["Matt Bennett"], 98)
try card("home-en", "FAITH · PERSUASION · MONEY", ["Hi, I’m Matt."], 102)
try card("home-fr", "FOI · PERSUASION · ARGENT", ["Salut, c’est Matt."], 81)
try card("about-en", "ABOUT ME", ["From the pulpit", "*to marketing."], 86)
try card("about-fr", "À PROPOS DE MOI", ["De la chaire", "*au marketing."], 86)
try card("welcome-en", "FIRST POST", ["Hello, and", "*welcome."], 94)
try card("welcome-fr", "PREMIER BILLET", ["Bonjour et", "*bienvenue!"], 94)
try card("mud-en", "CHURCH NEXT DOOR  /  01", ["Is It Time to Start Over?", "The Church and the", "*Big Ball of Mud"], 58, dark: true)
try card("mud-fr", "CHURCH NEXT DOOR  /  01", ["Est-il temps de", "repartir à neuf?", "L’Église et la", "*grosse boule de boue"], 54, dark: true)
try card("church-en", "CHURCH PLANTING", ["Church", "*Next Door"], 90, dark: true)
try card("church-fr", "IMPLANTATION D’ÉGLISES", ["Church", "*Next Door"], 90, dark: true)
try card("manipulation-en", "A SERIES IN NINE ESSAYS", ["Refusing to Be", "*Manipulated"], 82, dark: true)
try card("manipulation-fr", "UNE SÉRIE EN NEUF ESSAIS", ["Refuser de se", "*laisser manipuler"], 74, dark: true)
try card("manipulation-01-en", "REFUSING TO BE MANIPULATED  /  01", ["The Business of", "Keeping You", "*Angry"], 75)
try card("manipulation-01-fr", "REFUSER DE SE LAISSER MANIPULER  /  01", ["Le commerce", "*de l’indignation"], 79)
try card("manipulation-02-en", "REFUSING TO BE MANIPULATED  /  02", ["What Happens to", "Us When We’re", "*Afraid or Angry"], 74)
try card("manipulation-02-fr", "REFUSER DE SE LAISSER MANIPULER  /  02", ["Quand la peur", "et la colère", "*s’en mêlent"], 78)
