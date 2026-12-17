package com.kyntus.coprod_backend.service;

import com.kyntus.coprod_backend.domain.ImportKind;
import com.kyntus.coprod_backend.dto.ImportResponseDto;
import com.kyntus.coprod_backend.entity.ImportBatch;
import com.kyntus.coprod_backend.repository.ImportBatchRepository;
import com.kyntus.coprod_backend.repository.InterventionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.dhatim.fastexcel.reader.Cell;
import org.dhatim.fastexcel.reader.CellType;
import org.dhatim.fastexcel.reader.ReadableWorkbook;
import org.dhatim.fastexcel.reader.Row;
import org.dhatim.fastexcel.reader.Sheet;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.InputStream;
import java.math.BigDecimal;
import java.sql.Date;
import java.sql.Types;
import java.text.Normalizer;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.IsoFields;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.*;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@Slf4j
public class ExcelParserService {

    private final ImportBatchRepository importBatchRepository;
    private final InterventionRepository interventionRepository;
    private final JdbcTemplate jdbcTemplate;

    private static final int BATCH_SIZE = 2000;

    private static final String INSERT_SQL = """
        INSERT INTO interventions (
            batch_id, region, type, statut, semaine,
            num_inter, date_rdv, societe, motif_echec, echec_niveau_1, echec_niveau_2, non_clos_pda,
            technicien, commentaire
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """;

    private static final DateTimeFormatter[] DATE_FORMATTERS = new DateTimeFormatter[]{
            DateTimeFormatter.ISO_LOCAL_DATE,
            DateTimeFormatter.ofPattern("dd/MM/yyyy"),
            DateTimeFormatter.ofPattern("d/M/yyyy"),
            DateTimeFormatter.ofPattern("yyyy/MM/dd")
    };

    /** Date dans le nom de feuille : EXPORT_INTER_(03-12-2026_06h19) ou 2026-12-03. */
    private static final Pattern SHEET_DATE_DMY = Pattern.compile("(\\d{2})[-_./](\\d{2})[-_./](\\d{4})");
    private static final Pattern SHEET_DATE_YMD = Pattern.compile("(\\d{4})[-_./](\\d{2})[-_./](\\d{2})");

    @Transactional
    public ImportResponseDto importExcelFile(MultipartFile file) {
        return importExcelFile(file, ImportKind.ACTIVITE);
    }

    @Transactional
    public ImportResponseDto importExcelFile(MultipartFile file, ImportKind kind) {
        long startTime = System.currentTimeMillis();
        validateFile(file);

        String originalFilename = file.getOriginalFilename() != null ? file.getOriginalFilename() : "export.xlsx";

        // 1. Créer le batch parent pour récupérer son ID
        ImportBatch batch = ImportBatch.builder()
                .fileName(originalFilename)
                .totalRows(0)
                .processingTimeMs(0L)
                .uploadedAt(LocalDateTime.now())
                .kind(kind.name())
                .build();
        batch = importBatchRepository.saveAndFlush(batch);
        final Long batchId = batch.getId();

        int totalInserted = 0;

        try (InputStream is = file.getInputStream();
             ReadableWorkbook workbook = new ReadableWorkbook(is)) {

            Sheet sheet = workbook.getFirstSheet();
            if (sheet == null) {
                throw new IllegalArgumentException("Le fichier Excel ne contient aucune feuille.");
            }
            batch.setExportDate(parseExportDate(sheet.getName()));
            final boolean isStock = kind == ImportKind.STOCK_NON_CLOS;

            Map<String, Integer> colIndexMap = new HashMap<>();
            List<Object[]> batchArgs = new ArrayList<>(BATCH_SIZE);

            try (Stream<Row> rows = sheet.openStream()) {
                Iterator<Row> iterator = rows.iterator();

                if (!iterator.hasNext()) {
                    throw new IllegalArgumentException("Le fichier Excel est vide.");
                }

                // 2. Lire et mapper dynamiquement la ligne d'en-tête (Header)
                Row headerRow = iterator.next();
                mapHeaders(headerRow, colIndexMap);
                validateRequiredColumns(colIndexMap, kind);

                int idxRegion = colIndexMap.get("REGION");
                int idxType = colIndexMap.get("TYPE");
                Integer idxStatut = colIndexMap.get("STATUT");
                Integer idxSemaine = colIndexMap.get("SEMAINE");

                Integer idxNumInter = colIndexMap.get("NUM INTER");
                Integer idxDateRdv = colIndexMap.get("DATE DE RDV");
                Integer idxSociete = colIndexMap.get("SOCIETE");
                Integer idxMotifEchec = colIndexMap.get("MOTIF ECHEC");
                Integer idxEchecNiv1 = colIndexMap.get("ECHEC NIVEAU 1");
                Integer idxEchecNiv2 = colIndexMap.get("ECHEC NIVEAU 2");
                Integer idxNonClosPda = colIndexMap.get("NON CLOS PDA");
                Integer idxTechNom = colIndexMap.get("NOM TECHNICIEN");
                Integer idxTechPrenom = colIndexMap.get("PRENOM TECHNICIEN");
                Integer idxCommentaire = colIndexMap.containsKey("COMMENTAIRES TECHNICIEN")
                        ? colIndexMap.get("COMMENTAIRES TECHNICIEN")
                        : colIndexMap.get("COMMENTAIRES CLOTURE");

                // 3. Streamer toutes les lignes et insérer par paquets de 2000
                while (iterator.hasNext()) {
                    Row row = iterator.next();
                    if (row == null || row.getCellCount() == 0) {
                        continue;
                    }

                    String region = normalizeUpper(getStringCell(row, idxRegion));
                    String type = normalizeUpper(getStringCell(row, idxType));
                    String statut = idxStatut != null ? normalizeUpper(getStringCell(row, idxStatut)) : null;
                    Integer semaine = idxSemaine != null ? getIntegerCell(row, idxSemaine) : null;
                    String numInter = idxNumInter != null ? truncate(getStringCell(row, idxNumInter), 50) : null;
                    LocalDate dateRdv = idxDateRdv != null ? getDateCell(row, idxDateRdv) : null;

                    // Ignorer les lignes complètement vides en fin de feuille
                    if (region == null && type == null && statut == null && semaine == null
                            && numInter == null && dateRdv == null) {
                        continue;
                    }

                    // Export non clos : pas de colonne Semaine -> semaine ISO de la date de RDV
                    if (semaine == null && dateRdv != null) {
                        semaine = dateRdv.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR);
                    }
                    String societe = idxSociete != null ? truncate(normalizeUpper(getStringCell(row, idxSociete)), 100) : null;
                    String motifEchec = idxMotifEchec != null ? truncate(normalizeUpper(getStringCell(row, idxMotifEchec)), 100) : null;
                    String echecNiv1 = idxEchecNiv1 != null ? truncate(getStringCell(row, idxEchecNiv1), 150) : null;
                    String echecNiv2 = idxEchecNiv2 != null ? truncate(getStringCell(row, idxEchecNiv2), 255) : null;
                    String nonClosPda = idxNonClosPda != null ? truncate(normalizeUpper(getStringCell(row, idxNonClosPda)), 20) : null;
                    String technicien = isStock ? truncate(joinName(
                            idxTechPrenom != null ? getStringCell(row, idxTechPrenom) : null,
                            idxTechNom != null ? getStringCell(row, idxTechNom) : null), 150) : null;
                    String commentaire = isStock && idxCommentaire != null
                            ? truncate(collapseSpaces(getStringCell(row, idxCommentaire)), 500) : null;

                    batchArgs.add(new Object[]{
                            batchId,
                            truncate(region, 50),
                            truncate(type, 50),
                            truncate(statut, 100),
                            semaine,
                            numInter,
                            dateRdv != null ? Date.valueOf(dateRdv) : null,
                            societe,
                            motifEchec,
                            echecNiv1,
                            echecNiv2,
                            nonClosPda,
                            technicien,
                            commentaire
                    });

                    if (batchArgs.size() >= BATCH_SIZE) {
                        flushBatch(batchArgs);
                        totalInserted += batchArgs.size();
                        batchArgs.clear();
                    }
                }

                if (!batchArgs.isEmpty()) {
                    flushBatch(batchArgs);
                    totalInserted += batchArgs.size();
                    batchArgs.clear();
                }
            }
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (Exception e) {
            log.error("Erreur lors du parsing Excel pour le fichier {}", originalFilename, e);
            throw new RuntimeException("Erreur lors de la lecture du fichier Excel : " + e.getMessage(), e);
        }

        long elapsedMs = System.currentTimeMillis() - startTime;
        batch.setTotalRows(totalInserted);
        batch.setProcessingTimeMs(elapsedMs);
        importBatchRepository.save(batch);

        log.info("Import terminé : '{}' -> {} lignes insérées en {} ms", originalFilename, totalInserted, elapsedMs);

        return ImportResponseDto.builder()
                .batchId(batch.getId())
                .fileName(batch.getFileName())
                .totalRowsInserted(totalInserted)
                .processingTimeMs(elapsedMs)
                .uploadedAt(batch.getUploadedAt())
                .kind(batch.getKind())
                .exportDate(batch.getExportDate())
                .message("Fichier importé avec succès (" + totalInserted + " lignes en " + elapsedMs + " ms)")
                .build();
    }

    @Transactional(readOnly = true)
    public List<ImportResponseDto> getAllBatches(ImportKind kind) {
        return importBatchRepository.findAllByKind(kind.name())
                .stream()
                .map(b -> ImportResponseDto.builder()
                        .batchId(b.getId())
                        .fileName(b.getFileName())
                        .totalRowsInserted(b.getTotalRows())
                        .processingTimeMs(b.getProcessingTimeMs())
                        .uploadedAt(b.getUploadedAt())
                        .kind(b.getKind() != null ? b.getKind() : ImportKind.ACTIVITE.name())
                        .exportDate(b.getExportDate())
                        .message("Importé")
                        .build())
                .toList();
    }

    @Transactional
    public void deleteBatch(Long batchId) {
        if (!importBatchRepository.existsById(batchId)) {
            throw new IllegalArgumentException("Batch introuvable avec l'ID : " + batchId);
        }
        interventionRepository.deleteByBatchId(batchId);
        importBatchRepository.deleteById(batchId);
    }

    private void flushBatch(List<Object[]> batchArgs) {
        int[] argTypes = new int[]{
                Types.BIGINT, Types.VARCHAR, Types.VARCHAR, Types.VARCHAR, Types.INTEGER,
                Types.VARCHAR, Types.DATE, Types.VARCHAR, Types.VARCHAR, Types.VARCHAR, Types.VARCHAR, Types.VARCHAR,
                Types.VARCHAR, Types.VARCHAR
        };
        jdbcTemplate.batchUpdate(INSERT_SQL, batchArgs, argTypes);
    }

    private void validateFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Veuillez sélectionner un fichier Excel non vide.");
        }
        String name = file.getOriginalFilename();
        if (name == null || !name.toLowerCase(Locale.ROOT).endsWith(".xlsx")) {
            throw new IllegalArgumentException("Format non supporté. Veuillez uploader un fichier .xlsx");
        }
    }

    private void mapHeaders(Row headerRow, Map<String, Integer> colIndexMap) {
        for (int i = 0; i < headerRow.getCellCount(); i++) {
            String rawHeader = getStringCell(headerRow, i);
            if (rawHeader != null) {
                String normalized = normalizeUpper(rawHeader);
                if ("RAGION".equals(normalized)) normalized = "REGION";
                if ("STATUS".equals(normalized)) normalized = "STATUT";
                colIndexMap.putIfAbsent(normalized, i);
            }
        }
    }

    private void validateRequiredColumns(Map<String, Integer> colIndexMap, ImportKind kind) {
        List<String> required = kind == ImportKind.STOCK_NON_CLOS
                ? List.of("REGION", "TYPE", "DATE DE RDV")
                : List.of("REGION", "TYPE", "STATUT", "SEMAINE");
        List<String> missing = required.stream()
                .filter(col -> !colIndexMap.containsKey(col))
                .toList();

        if (missing.isEmpty()) return;

        if (kind == ImportKind.ACTIVITE && missing.equals(List.of("SEMAINE")) && colIndexMap.containsKey("DATE DE RDV")) {
            throw new IllegalArgumentException(
                    "Ce fichier n'a pas de colonne Semaine : s'il s'agit d'un export « Non clos », "
                            + "injectez-le depuis la page Stock non clos.");
        }
        throw new IllegalArgumentException("Colonnes obligatoires manquantes dans l'Excel : " + String.join(", ", missing));
    }

    static LocalDate parseExportDate(String sheetName) {
        if (sheetName == null) return null;
        try {
            Matcher dmy = SHEET_DATE_DMY.matcher(sheetName);
            if (dmy.find()) {
                return LocalDate.of(Integer.parseInt(dmy.group(3)), Integer.parseInt(dmy.group(2)), Integer.parseInt(dmy.group(1)));
            }
            Matcher ymd = SHEET_DATE_YMD.matcher(sheetName);
            if (ymd.find()) {
                return LocalDate.of(Integer.parseInt(ymd.group(1)), Integer.parseInt(ymd.group(2)), Integer.parseInt(ymd.group(3)));
            }
        } catch (Exception ignored) {
            // date invalide (ex : 31-02-2026) -> repli sur la date d'injection
        }
        return null;
    }

    private static String joinName(String prenom, String nom) {
        String p = prenom != null ? prenom.trim() : "";
        String n = nom != null ? nom.trim().toUpperCase(Locale.ROOT) : "";
        String full = (p + " " + n).trim();
        return full.isEmpty() ? null : full;
    }

    private static String collapseSpaces(String value) {
        if (value == null) return null;
        String v = value.replaceAll("\\s+", " ").trim();
        return v.isEmpty() ? null : v;
    }

    private String getStringCell(Row row, int colIdx) {
        if (colIdx < 0 || colIdx >= row.getCellCount()) return null;
        Cell cell = row.getCell(colIdx);
        if (cell == null || cell.getType() == CellType.EMPTY || cell.getType() == CellType.ERROR) {
            return null;
        }
        String text = cell.getText();
        if (text == null) return null;
        String trimmed = text.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private Integer getIntegerCell(Row row, int colIdx) {
        if (colIdx < 0 || colIdx >= row.getCellCount()) return null;
        Cell cell = row.getCell(colIdx);
        if (cell == null || cell.getType() == CellType.EMPTY || cell.getType() == CellType.ERROR) {
            return null;
        }
        try {
            if (cell.getType() == CellType.NUMBER) {
                BigDecimal num = cell.asNumber();
                return num != null ? num.intValue() : null;
            }
            String text = cell.getText();
            if (text == null || text.isBlank()) return null;
            String cleaned = text.trim().toUpperCase(Locale.ROOT).replace("S", "").trim();
            if (cleaned.contains(".")) {
                return (int) Double.parseDouble(cleaned);
            }
            return Integer.parseInt(cleaned);
        } catch (Exception e) {
            return null;
        }
    }

    private LocalDate getDateCell(Row row, int colIdx) {
        if (colIdx < 0 || colIdx >= row.getCellCount()) return null;
        Cell cell = row.getCell(colIdx);
        if (cell == null || cell.getType() == CellType.EMPTY || cell.getType() == CellType.ERROR) {
            return null;
        }
        try {
            if (cell.getType() == CellType.NUMBER) {
                LocalDateTime dt = cell.asDate();
                return dt != null ? dt.toLocalDate() : null;
            }
            String text = cell.getText();
            if (text == null || text.isBlank()) return null;
            String trimmed = text.trim();
            if (trimmed.length() >= 10) {
                trimmed = trimmed.substring(0, 10);
            }
            for (DateTimeFormatter formatter : DATE_FORMATTERS) {
                try {
                    return LocalDate.parse(trimmed, formatter);
                } catch (Exception ignored) {
                }
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    /**
     * Supprime les accents, trim et passe en MAJUSCULES.
     * Ex: "Clôture Terminée" -> "CLOTURE TERMINEE", "Réunion" -> "REUNION"
     */
    private String normalizeUpper(String input) {
        if (input == null || input.isBlank()) return null;
        String decomposed = Normalizer.normalize(input.trim(), Normalizer.Form.NFD);
        String withoutAccents = decomposed.replaceAll("\\p{M}", "");
        return withoutAccents.replaceAll("\\s+", " ").toUpperCase(Locale.ROOT);
    }

    private String truncate(String val, int maxLen) {
        if (val == null) return null;
        return val.length() <= maxLen ? val : val.substring(0, maxLen);
    }
}