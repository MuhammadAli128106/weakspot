/**
 * Syllabus topics for past-paper search, with the words examiners use for each.
 * Used to tag every ingested question and to map a student's free-text topic to questions.
 * Keywords are matched as word prefixes ("refract" matches refraction, refracted, refractive).
 */
export type PPSubject = "physics" | "cs";

export interface PPTopic {
  id: string;
  subject: PPSubject;
  name: string;
  keywords: string[];
}

const T = (subject: PPSubject, id: string, name: string, keywords: string): PPTopic => ({
  id,
  subject,
  name,
  keywords: keywords.split(",").map((k) => k.trim().toLowerCase()).filter(Boolean),
});

export const PP_TOPICS: PPTopic[] = [
  // Physics 5054
  T("physics", "measurement", "Measurement, scalars & vectors", "measur, micrometer, vernier, metre rule, ruler, stopwatch, pendulum, oscillation, period, precision, scalar, vector, resultant of, prefix"),
  T("physics", "motion", "Speed, velocity & acceleration", "speed, velocity, acceleration, accelerat, decelerat, distance-time, speed-time, distance–time, speed–time, free fall, falls from rest, uniform motion, gradient of the graph"),
  T("physics", "mass-density", "Mass, weight & density", "mass, weight, density, densit, gravitational field strength, kg/m3, g/cm3, displacement can, measuring cylinder, floats, sinks"),
  T("physics", "forces", "Forces & Newton's laws", "resultant force, force, friction, air resistance, drag, terminal velocity, hooke, spring constant, extension, load-extension, limit of proportionality, elastic, newton's, circular path, centripetal, circular motion"),
  T("physics", "moments", "Moments & stability", "moment, pivot, turning effect, equilibrium, centre of gravity, centre of mass, stability, stable, topple, see-saw, lever, beam, metre rule balanced"),
  T("physics", "momentum", "Momentum & impulse", "momentum, impulse, collision, collide, recoil, kg m/s, n s"),
  T("physics", "energy", "Energy, work & power", "energy, work done, power, efficiency, efficient, kinetic energy, gravitational potential, potential energy, energy store, joule, watt, conservation of energy"),
  T("physics", "energy-resources", "Energy resources", "renewable, non-renewable, fossil fuel, solar, wind turbine, hydroelectric, geothermal, tidal, biofuel, power station, generating electricity, producing electricity, sources of energy"),
  T("physics", "pressure", "Pressure", "pressure, pascal, manometer, barometer, hydraulic, depth of, below the surface, atmospheric pressure, n/m2"),
  T("physics", "particles", "Particles, gases & kinetic theory", "particle, molecule, brownian, kinetic model, kinetic theory, gas pressure, temperature of a gas, absolute zero, kelvin, evaporat, solid, liquid, gas expands, syringe, compressed"),
  T("physics", "thermal-properties", "Thermal properties & temperature", "specific heat capacity, latent heat, melting, melts, boiling, boils, freezing, condens, thermal expansion, expands when heated, thermometer, thermocouple, internal energy, change of state, j/(kg"),
  T("physics", "heat-transfer", "Conduction, convection & radiation", "conduction, conductor of thermal, convection, convection current, radiation from, infrared radiation, thermal radiation, insulat, vacuum flask, emitter, absorber, matt black, shiny"),
  T("physics", "waves", "General wave properties", "wave, wavelength, frequency, amplitude, transverse, longitudinal, ripple tank, diffraction, wavefront, crest, trough, hertz"),
  T("physics", "light", "Light: reflection, refraction & lenses", "light, reflection, reflect, refraction, refract, mirror, lens, converging, refractive index, critical angle, total internal reflection, optical fibre, prism, dispersion, focal, principal focus, virtual image, real image, normal, angle of incidence"),
  T("physics", "em-spectrum", "Electromagnetic spectrum", "electromagnetic spectrum, electromagnetic wave, radio wave, microwave, ultraviolet, x-ray, visible light, infrared, speed of light, 3.0 × 10"),
  T("physics", "sound", "Sound", "sound, echo, ultrasound, pitch, loudness, loud, compression, rarefaction, hearing, audible, clap, vibrat"),
  T("physics", "magnetism", "Magnetism", "magnet, magnetic field, magnetic field lines, compass, north pole, south pole, ferrous, soft iron, steel, induced magnetism, magnetised, demagnetis"),
  T("physics", "electricity", "Charge, current, p.d. & resistance", "charge, charged, electrostatic, static, current, potential difference, p.d., e.m.f, voltage, resistance, resistor, ohm, ammeter, voltmeter, coulomb, electrons flow, insulat, conductor"),
  T("physics", "circuits", "Electric circuits", "circuit, series, parallel, lamp, ldr, light-dependent resistor, thermistor, diode, potential divider, variable resistor, switch, cell, battery, combined resistance"),
  T("physics", "electrical-safety", "Electrical power & safety", "fuse, earth wire, circuit breaker, double insulation, kwh, kilowatt-hour, cost of, electrical power, live wire, neutral wire, mains, plug, overheating"),
  T("physics", "electromagnetic-effects", "Electromagnetic effects", "electromagnetic induction, induced e.m.f, induced current, generator, dynamo, motor, transformer, solenoid, electromagnet, relay, coil, turns, loudspeaker, a.c., alternating current, step-up, step-down, slip ring, split-ring"),
  T("physics", "nuclear", "Nuclear physics & radioactivity", "radioactiv, alpha, beta, gamma, half-life, nucleus, nuclei, nuclide, isotope, proton number, nucleon number, neutron, fission, fusion, background radiation, geiger, decay, ionising"),
  T("physics", "space", "Space physics", "the earth, earth's, moon, the sun, orbit, planet, star, galaxy, universe, red shift, redshift, light-year, solar system, comet, big bang, milky way"),

  // Computer Science 2210
  T("cs", "number-systems", "Binary, denary & hexadecimal", "binary, denary, hexadecimal, hex, two's complement, overflow, logical shift, left shift, right shift, binary addition, register contains, 8-bit"),
  T("cs", "data-representation", "Text, sound & images", "character set, ascii, unicode, sample rate, sampling rate, sample resolution, colour depth, image resolution, pixel, bitmap, sound wave, sound file"),
  T("cs", "data-storage", "Data storage & compression", "file size, kibibyte, mebibyte, gibibyte, kib, mib, gib, bit, byte, nibble, compression, compress, lossy, lossless, run length, rle"),
  T("cs", "data-transmission", "Data transmission", "packet, serial, parallel, simplex, half-duplex, full-duplex, duplex, usb, packet switching, header, payload, trailer, transmission, transmit"),
  T("cs", "error-detection", "Error detection", "parity, parity bit, parity byte, checksum, check digit, echo check, automatic repeat, arq, error detection, errors"),
  T("cs", "encryption", "Encryption", "encrypt, encryption, decrypt, symmetric, asymmetric, public key, private key, cipher, plaintext, ciphertext"),
  T("cs", "cpu", "CPU & the fetch–execute cycle", "cpu, central processing unit, processor, von neumann, fetch, decode, execute, register, mar, mdr, program counter, accumulator, alu, control unit, bus, cache, clock speed, cores, instruction set, embedded system"),
  T("cs", "input-output", "Input, output & sensors", "input device, output device, sensor, scanner, barcode, qr code, touch screen, touchscreen, printer, 3d printer, keyboard, microphone, speaker, actuator, projector, lcd, led, camera"),
  T("cs", "storage", "Memory & storage", "ram, rom, primary storage, secondary storage, magnetic, optical, solid state, ssd, hdd, hard disk, flash memory, virtual memory, cloud storage, storage device"),
  T("cs", "networks", "Network hardware & addressing", "network interface card, nic, mac address, ip address, router, ipv4, ipv6, static ip, dynamic ip"),
  T("cs", "software", "Software, OS & translators", "operating system, utility, application software, system software, interrupt, firmware, high-level language, low-level language, assembly language, assembler, compiler, interpreter, ide, translator, machine code"),
  T("cs", "internet", "The internet & the web", "internet, world wide web, url, http, https, web browser, browser, cookie, dns, domain name, web server, web page, website"),
  T("cs", "digital-currency", "Digital currency", "blockchain, digital currency, cryptocurrency"),
  T("cs", "cybersecurity", "Cybersecurity", "phishing, pharming, malware, virus, worm, trojan, spyware, ransomware, adware, firewall, proxy server, brute force, denial of service, ddos, hacking, hacker, social engineering, data interception, authentication, biometric, two-step, anti-malware, ssl, tls, secure socket"),
  T("cs", "emerging-tech", "Automated systems, robotics & AI", "automated system, robot, robotics, artificial intelligence, machine learning, expert system, knowledge base, inference engine, rule base"),
  T("cs", "algorithms", "Algorithms, flowcharts & testing", "algorithm, flowchart, pseudocode, decomposition, structure diagram, trace table, linear search, bubble sort, totalling, counting, validation, verification, range check, length check, type check, presence check, format check, check digit, test data, normal data, boundary data, erroneous, abnormal"),
  T("cs", "programming", "Programming concepts", "variable, constant, array, procedure, function, parameter, loop, iteration, selection, case of, for loop, while, repeat until, string handling, substring, file handling, data type, integer, real, boolean, char, library routine, maintainable program"),
  T("cs", "databases", "Databases & SQL", "database, table, field, record, primary key, sql, select, from, where, order by, query"),
  T("cs", "logic", "Boolean logic", "logic gate, logic circuit, truth table, and gate, or gate, not gate, nand, nor, xor, logic expression, boolean"),
];

export const PP_TOPIC_BY_ID: Record<string, PPTopic> = Object.fromEntries(PP_TOPICS.map((t) => [t.id, t]));
export const ppTopicsOf = (subject: PPSubject) => PP_TOPICS.filter((t) => t.subject === subject);
