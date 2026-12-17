# Project: coprod
_llm_extractor v3.0 · 2026-12-17 11:23 · 45 files · ~13,842 tokens_

> **How to read:** comments and import/using/package lines are stripped; files marked `[sig]` show signatures only: `{ … }` / `...` = body omitted; `[omitted]` = exists in the project but left out (token budget); `***` = redacted secret.

## Overview
**Stack:** Spring Boot 4.2.0, JPA/Hibernate, Lombok, PostgreSQL, Next.js 16, React 19, Three.js, TypeScript, Framer Motion
**Files:** java 37, tsx 23, css 19, ts 8, md 3, yaml 2, dockerfile 2, groovy 2, properties 2, json 2, xml 1, js 1
**Manifests:**
- `coprod-backend/build.gradle` — deps: spring-boot-starter-data-jpa, spring-boot-starter-validation, fastexcel-reader, spring-boot-starter-webmvc, lombok, postgresql, lombok
- `coprod-frontend/package.json` — scripts: dev=`next dev -p 1882` | build=`next build` | start=`next start -p 1882` | lint=`next lint` · deps: @types/three@0.187.0, framer-motion@14.14.0, html-to-image@1.11.13, lucide-react@1.85.0, next@16.4.6, react@19.3.0, react-dom@19.3.0, recharts@3.11.3, three@0.187.0 · devDeps: @types/node, @types/react, @types/react-dom, eslint, eslint-config-next, typescript

### API endpoints
- **DashboardController**: GET /api/dashboard (getDashboard) · GET /api/dashboard/echecs (getFailureAnalysis)
- **ImportController**: POST /api/imports/upload (uploadExcel) · GET /api/imports (listImports) · DELETE /api/imports/{batchId} (deleteImport)
- **StockController**: GET /api/stock (getStock) · PUT /api/stock/situations/{numInter} (saveSituation)

### Front routes
- pages: `/` · `/dashboard` · `/dashboard/stock`

### Data models
ImportBatch, StockSituation

## Structure
```
coprod/
  .github/workflows/ (1 files omitted)
  coprod-backend/
    gradle/wrapper/ (1 files omitted)
    src/
      main/
        java/com/kyntus/coprod_backend/
          config/
            CorsConfig.java [sig]
          controller/
            DashboardController.java
            ImportController.java [sig]
            StockController.java [sig]
          domain/
            FailurePorteur.java [sig]
            ImportKind.java [sig]
            StockTranche.java [sig]
          dto/
            DashboardResponseDto.java
            FailureAnalysisDto.java
            FailureCodeStatDto.java
            ImportResponseDto.java
            KpiSummaryDto.java
            PorteurStatDto.java
            StockAnalysisDto.java
            StockDossierDto.java
            StockSituationDto.java
            StockSnapshotDto.java
            StockStatutDto.java
            StockTrancheDto.java
            WeeklyFailureDto.java
            WeeklyStatDto.java
          entity/
            ImportBatch.java
            Intervention.java
            StockSituation.java
          exception/
            GlobalExceptionHandler.java [sig]
          repository/
            ImportBatchRepository.java
            InterventionRepository.java
            StockSituationRepository.java
          service/
            DashboardService.java [sig]
            ExcelParserService.java [sig]
            FailureAnalysisService.java [sig]
            StockService.java [sig]
          CoprodBackendApplication.java
        resources/
          application.properties
      test/java/com/kyntus/coprod_backend/ (4 files omitted)
    Dockerfile [omitted]
    build.gradle [omitted]
    pom.xml [omitted]
    settings.gradle [omitted]
  coprod-frontend/
    app/
      dashboard/
        components/
          backgrounds/ (2 files omitted)
          cards/ (4 files omitted)
          charts/ (3 files omitted)
          failures/ (3 files omitted)
          filters/ (4 files omitted)
          layout/ (4 files omitted)
          stock/ (6 files omitted)
          tables/
            WeeklyStatsTable.tsx [sig]
            WeeklyStatsTable.module.css [omitted]
          ui/
            animations/ (5 files omitted)
            capture/
              CaptureButton.tsx [sig]
              captureElement.ts [sig]
              saveImage.ts [sig]
              CaptureButton.module.css [omitted]
          upload/ (2 files omitted)
        stock/ (2 files omitted)
        dashboard.module.css [omitted]
        page.tsx [omitted]
      layout.tsx
      page.tsx
      globals.css [omitted]
      page.module.css [omitted]
    services/
      api.ts [sig]
    types/
      coprod.ts
    README.md
    eslint.config.mjs
    next.config.ts
    AGENTS.md [omitted]
    Dockerfile [omitted]
    package.json [omitted]
    tsconfig.json [omitted]
  AGENTS.md [omitted]
  docker-compose.yaml [omitted]
```

## Files

### coprod-backend/src/main/java/com/kyntus/coprod_backend/CoprodBackendApplication.java
```java
@SpringBootApplication
public class CoprodBackendApplication {

	public static void main(String[] args) {
		SpringApplication.run(CoprodBackendApplication.class, args);
	}

}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/config/CorsConfig.java · signatures only
```java
@Configuration
public class CorsConfig {

    @Value("${app.cors.allowed-origins:http://localhost:3000}")
    private String allowedOrigins;

    @Bean
    public CorsFilter corsFilter() { … }
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/controller/DashboardController.java
```java
@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
public class DashboardController {

    private final DashboardService dashboardService;
    private final FailureAnalysisService failureAnalysisService;

    @GetMapping
    public ResponseEntity<DashboardResponseDto> getDashboard(
            @RequestParam(required = false) Long batchId,
            @RequestParam(required = false) String region,
            @RequestParam(required = false) String type
    ) {
        return ResponseEntity.ok(dashboardService.getDashboardStats(batchId, region, type));
    }

    @GetMapping("/echecs")
    public ResponseEntity<FailureAnalysisDto> getFailureAnalysis(
            @RequestParam(required = false) Long batchId,
            @RequestParam(required = false) String region,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) Integer weeks,
            @RequestParam(required = false) List<Integer> semaines,
            @RequestParam(required = false) String societe
    ) {
        return ResponseEntity.ok(failureAnalysisService.analyse(batchId, region, type, weeks, semaines, societe));
    }
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/controller/ImportController.java · signatures only
```java
@RestController
@RequestMapping("/api/imports")
@RequiredArgsConstructor
public class ImportController {

    private final ExcelParserService excelParserService;

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ImportResponseDto> uploadExcel(
            @RequestParam("file") MultipartFile file,
            @RequestParam(required = false) String kind) { … }

    @GetMapping
    public ResponseEntity<List<ImportResponseDto>> listImports(@RequestParam(required = false) String kind) { … }

    @DeleteMapping("/{batchId}")
    public ResponseEntity<Object> deleteImport(@PathVariable Long batchId) { … }
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/controller/StockController.java · signatures only
```java
@RestController
@RequestMapping("/api/stock")
@RequiredArgsConstructor
public class StockController {

    private final StockService stockService;

    @GetMapping
    public ResponseEntity<StockAnalysisDto> getStock(
            @RequestParam(required = false) Long batchId,
            @RequestParam(required = false) String region,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String societe,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateRef
    ) { … }

    @PutMapping("/situations/{numInter}")
    public ResponseEntity<StockSituationDto> saveSituation(
            @PathVariable String numInter,
            @RequestBody StockSituationDto body
    ) { … }
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/domain/FailurePorteur.java · signatures only
```java
public enum FailurePorteur {
    ANC("ANC", List.of("A5", "S1", "S3", "R0", "R2")),
    ANC_RESEAUX("ANC – Réseaux", List.of("O6", "E1")),
    ATS("ATS", List.of("R4", "R1", "R2")),
    SOL_TECH("SOL TECH", List.of("S7", "O8", "O9")),
    CDD("CDD", List.of("T7", "T9")),
    GUF("GUF", List.of("R3")),
    NON_CLASSE("Non classé", List.of());

    public static final String R2_ANC = "R2_ANC";
    public static final String R2_ATS = "R2_ATS";
    public static final String UNKNOWN_CODE = "N/C";

    private static final Pattern CODE_PATTERN = Pattern.compile("^([A-Z]\\d{1,2})\\b");

    private static final Map<String, FailurePorteur> BY_CODE = Map.ofEntries(
            Map.entry("A5", ANC), Map.entry("S1", ANC), Map.entry("S3", ANC), Map.entry("R0", ANC),
            Map.entry(R2_ANC, ANC),
            Map.entry("O6", ANC_RESEAUX), Map.entry("E1", ANC_RESEAUX),
            Map.entry("R4", ATS), Map.entry("R1", ATS), Map.entry(R2_ATS, ATS),
            Map.entry("S7", SOL_TECH), Map.entry("O8", SOL_TECH), Map.entry("O9", SOL_TECH),
            Map.entry("T7", CDD), Map.entry("T9", CDD),
            Map.entry("R3", GUF)
    );

    private final String label;
    private final List<String> codes;

    FailurePorteur(String label, List<String> codes) { … }

    public String getLabel() { … }

    public List<String> getCodes() { … }

    public static String resolveCodeKey(String motifEchec, String echecNiveau1, String echecNiveau2) { … }

    public static FailurePorteur fromCodeKey(String codeKey) { … }

    public static String displayLabel(String codeKey) { … }

    private static String extractCode(String raw) { … }

    private static boolean isRefusRdv(String raw) { … }

    private static String normalize(String raw) { … }
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/domain/ImportKind.java · signatures only
```java
public enum ImportKind {
    ACTIVITE,
    STOCK_NON_CLOS;

    public static ImportKind from(String value) { … }
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/domain/StockTranche.java · signatures only
```java
public enum StockTranche {
    LT5("<5 j", 0, 5),
    GT5(">5 j", 6, 15),
    GT15(">15 j", 16, 30),
    GT30(">30 j", 31, 60),
    GT60(">60 j", 61, null),
    SANS_DATE("Sans date", null, null);

    private final String label;
    private final Integer minJours;
    private final Integer maxJours;

    StockTranche(String label, Integer minJours, Integer maxJours) { … }

    public String getLabel() { … }

    public Integer getMinJours() { … }

    public Integer getMaxJours() { … }

    public static Integer ageInDays(LocalDate dateRdv, LocalDate dateReference) { … }

    public static StockTranche ofAge(Integer age) { … }

    public static StockTranche of(LocalDate dateRdv, LocalDate dateReference) { … }

    public boolean isOver15() { … }

    public boolean isOver30() { … }

    public static LocalDate defaultReference(LocalDate exportDate, LocalDate uploadDate) { … }
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/dto/DashboardResponseDto.java
```java
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DashboardResponseDto {
    private Long batchId;
    private String fileName;
    private LocalDateTime uploadedAt;
    private String region;
    private String type;
    private KpiSummaryDto kpis;
    private List<WeeklyStatDto> weeklyEvolution;
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/dto/FailureAnalysisDto.java
```java
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FailureAnalysisDto {
    private Long batchId;
    private String fileName;
    private LocalDateTime uploadedAt;
    private String region;
    private String type;
    private String societe;
    private List<Integer> semaines;
    private List<Integer> semainesDisponibles;
    private List<String> societesDisponibles;
    private List<WeeklyFailureDto> weekly;
    private long totalInterventions;
    private long totalEchecs;
    private double tauxGlobal;
    private Double deltaPoints;
    private List<PorteurStatDto> porteurs;
    private List<FailureCodeStatDto> topCodes;
    private List<FailureCodeStatDto> detailCodes;
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/dto/FailureCodeStatDto.java
```java
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FailureCodeStatDto {
    private String code;
    private String label;
    private String libelle;
    private String porteur;
    private List<Long> parSemaine;
    private long total;
    private double part;
    private boolean autres;
    private List<String> codesInclus;
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/dto/ImportResponseDto.java
```java
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ImportResponseDto {
    private Long batchId;
    private String fileName;
    private Integer totalRowsInserted;
    private Long processingTimeMs;
    private LocalDateTime uploadedAt;
    private String kind;
    private LocalDate exportDate;
    private String message;
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/dto/KpiSummaryDto.java
```java
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class KpiSummaryDto {
    private long volumeTotal;
    private long volumeOk;
    private double tauxMoyen;
    private double volumeMoyenSemaine;
    private long volumeMax;
    private Integer semaineMax;
    private Integer maxSemaine;
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/dto/PorteurStatDto.java
```java
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PorteurStatDto {
    private String porteur;
    private String label;
    private List<String> codes;
    private long total;
    private double part;
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/dto/StockAnalysisDto.java
```java
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StockAnalysisDto {
    private Long batchId;
    private String fileName;
    private LocalDateTime uploadedAt;
    private LocalDate exportDate;
    private LocalDate dateReference;
    private LocalDate dateReferenceDefaut;
    private String region;
    private String type;
    private String societe;
    private List<String> societesDisponibles;

    private long totalStock;
    private long totalRacc;
    private long totalSav;
    private long totalAutres;
    private double partRacc;
    private double partSav;
    private long ancienneteSup15;
    private double partSup15;
    private long ancienneteSup30;
    private double partSup30;
    private long sansDate;
    private long premieresTranches;
    private double partPremieresTranches;
    private Double ancienneteMoyenne;

    private List<StockTrancheDto> tranches;
    private List<StockStatutDto> statuts;
    private List<StockDossierDto> dossiers;

    private List<StockSnapshotDto> historique;
    private Double backlogMoyen;
    private Long deltaPrecedent;
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/dto/StockDossierDto.java
```java
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StockDossierDto {
    private String numInter;
    private String type;
    private String region;
    private String statut;
    private String societe;
    private String technicien;
    private LocalDate dateRdv;
    private Integer anciennete;
    private String tranche;
    private String commentaire;
    private String situation;
    private LocalDateTime situationMaj;
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/dto/StockSituationDto.java
```java
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StockSituationDto {
    private String numInter;
    private String situation;
    private LocalDateTime updatedAt;
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/dto/StockSnapshotDto.java
```java
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StockSnapshotDto {
    private Long batchId;
    private String fileName;
    private LocalDate dateReference;
    private Integer semaine;
    private String label;
    private long total;
    private long racc;
    private long sav;
    private long sup15;
    private long sup30;
    private boolean courant;
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/dto/StockStatutDto.java
```java
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StockStatutDto {
    private String statut;
    private long total;
    private double part;
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/dto/StockTrancheDto.java
```java
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StockTrancheDto {
    private String code;
    private String label;
    private Integer minJours;
    private Integer maxJours;
    private long racc;
    private long sav;
    private long autres;
    private long total;
    private double part;
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/dto/WeeklyFailureDto.java
```java
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WeeklyFailureDto {
    private Integer semaine;
    private String label;
    private long interventions;
    private long echecs;
    private double tauxEchec;
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/dto/WeeklyStatDto.java
```java
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WeeklyStatDto {
    private Integer semaine;
    private String label;
    private long volumeTotal;
    private long volumeOk;
    private double taux;
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/entity/ImportBatch.java
```java
@Entity
@Table(name = "import_batches")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ImportBatch {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "file_name", nullable = false, length = 255)
    private String fileName;

    @Column(name = "total_rows", nullable = false)
    private Integer totalRows;

    @Column(name = "processing_time_ms", nullable = false)
    private Long processingTimeMs;

    @Column(name = "uploaded_at", nullable = false)
    private LocalDateTime uploadedAt;

    @Column(name = "kind", length = 30)
    private String kind;

    @Column(name = "export_date")
    private LocalDate exportDate;

    @PrePersist
    protected void onCreate() {
        if (this.uploadedAt == null) {
            this.uploadedAt = LocalDateTime.now();
        }
    }
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/entity/Intervention.java
```java
@Entity
@Table(
        name = "interventions",
        indexes = {
                @Index(name = "idx_inter_batch_region_type", columnList = "batch_id, region, type"),
                @Index(name = "idx_inter_batch_region_type_semaine", columnList = "batch_id, region, type, semaine"),
                @Index(name = "idx_inter_statut", columnList = "statut")
        }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Intervention {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "batch_id", nullable = false)
    private ImportBatch batch;

    @Column(name = "region", length = 50)
    private String region;

    @Column(name = "type", length = 50)
    private String type;

    @Column(name = "statut", length = 100)
    private String statut;

    @Column(name = "semaine")
    private Integer semaine;

    @Column(name = "num_inter", length = 50)
    private String numInter;

    @Column(name = "date_rdv")
    private LocalDate dateRdv;

    @Column(name = "societe", length = 100)
    private String societe;

    @Column(name = "motif_echec", length = 100)
    private String motifEchec;

    @Column(name = "echec_niveau_1", length = 150)
    private String echecNiveau1;

    @Column(name = "echec_niveau_2", length = 255)
    private String echecNiveau2;

    @Column(name = "non_clos_pda", length = 20)
    private String nonClosPda;

    @Column(name = "technicien", length = 150)
    private String technicien;

    @Column(name = "commentaire", length = 500)
    private String commentaire;
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/entity/StockSituation.java
```java
@Entity
@Table(name = "stock_situations")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StockSituation {

    @Id
    @Column(name = "num_inter", length = 50)
    private String numInter;

    @Column(name = "situation", length = 500, nullable = false)
    private String situation;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/exception/GlobalExceptionHandler.java · signatures only
```java
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Object> handleBadRequest(IllegalArgumentException ex) { … }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<Object> handleMaxSize(MaxUploadSizeExceededException ex) { … }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Object> handleGeneric(Exception ex) { … }

    private ResponseEntity<Object> buildError(HttpStatus status, String message) { … }
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/repository/ImportBatchRepository.java
```java
@Repository
public interface ImportBatchRepository extends JpaRepository<ImportBatch, Long> {

    Optional<ImportBatch> findTopByOrderByUploadedAtDesc();

    List<ImportBatch> findAllByOrderByUploadedAtDesc();

    @Query("SELECT b FROM ImportBatch b WHERE COALESCE(b.kind, 'ACTIVITE') = :kind ORDER BY b.uploadedAt DESC, b.id DESC")
    List<ImportBatch> findAllByKind(@Param("kind") String kind);

    default Optional<ImportBatch> findLatestByKind(String kind) {
        return findAllByKind(kind).stream().findFirst();
    }
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/repository/InterventionRepository.java
```java
@Repository
public interface InterventionRepository extends JpaRepository<Intervention, Long> {

    interface GlobalAggregationProjection {
        Long getVolumeTotal();
        Long getVolumeOk();
        Integer getMaxSemaine();
    }

    interface WeeklyAggregationProjection {
        Integer getSemaine();
        Long getVolumeTotal();
        Long getVolumeOk();
    }

    @Query("""
        SELECT COUNT(i.id) AS volumeTotal,
               COALESCE(SUM(CASE WHEN i.statut = 'CLOTURE TERMINEE' THEN 1L ELSE 0L END), 0L) AS volumeOk,
               MAX(i.semaine) AS maxSemaine
        FROM Intervention i
        WHERE i.batch.id = :batchId
          AND (:region IS NULL OR i.region = :region)
          AND (:type IS NULL OR i.type = :type)
    """)
    GlobalAggregationProjection getGlobalAggregation(
            @Param("batchId") Long batchId,
            @Param("region") String region,
            @Param("type") String type
    );

    @Query("""
        SELECT i.semaine AS semaine,
               COUNT(i.id) AS volumeTotal,
               COALESCE(SUM(CASE WHEN i.statut = 'CLOTURE TERMINEE' THEN 1L ELSE 0L END), 0L) AS volumeOk
        FROM Intervention i
        WHERE i.batch.id = :batchId
          AND (:region IS NULL OR i.region = :region)
          AND (:type IS NULL OR i.type = :type)
          AND i.semaine IS NOT NULL
        GROUP BY i.semaine
        ORDER BY i.semaine ASC
    """)
    List<WeeklyAggregationProjection> getWeeklyAggregation(
            @Param("batchId") Long batchId,
            @Param("region") String region,
            @Param("type") String type
    );

    interface WeeklyFailureProjection {
        Integer getSemaine();
        Long getInterventions();
        Long getEchecs();
    }

    interface FailureCodeProjection {
        Integer getSemaine();
        String getMotifEchec();
        String getEchecNiveau1();
        String getEchecNiveau2();
        Long getTotal();
    }

    @Query("""
        SELECT i.semaine AS semaine,
               COUNT(i.id) AS interventions,
               COALESCE(SUM(CASE WHEN i.statut = 'ECHEC TERMINE' THEN 1L ELSE 0L END), 0L) AS echecs
        FROM Intervention i
        WHERE i.batch.id = :batchId
          AND (:region IS NULL OR i.region = :region)
          AND (:type IS NULL OR i.type = :type)
          AND (:societe IS NULL OR i.societe = :societe)
          AND i.semaine IS NOT NULL
        GROUP BY i.semaine
        ORDER BY i.semaine ASC
    """)
    List<WeeklyFailureProjection> getWeeklyFailures(
            @Param("batchId") Long batchId,
            @Param("region") String region,
            @Param("type") String type,
            @Param("societe") String societe
    );

    @Query("""
        SELECT DISTINCT i.societe
        FROM Intervention i
        WHERE i.batch.id = :batchId
          AND (:region IS NULL OR i.region = :region)
          AND (:type IS NULL OR i.type = :type)
          AND i.societe IS NOT NULL
        ORDER BY i.societe ASC
    """)
    List<String> findDistinctSocietes(
            @Param("batchId") Long batchId,
            @Param("region") String region,
            @Param("type") String type
    );

    @Query("""
        SELECT i.semaine AS semaine,
               i.motifEchec AS motifEchec,
               i.echecNiveau1 AS echecNiveau1,
               i.echecNiveau2 AS echecNiveau2,
               COUNT(i.id) AS total
        FROM Intervention i
        WHERE i.batch.id = :batchId
          AND (:region IS NULL OR i.region = :region)
          AND (:type IS NULL OR i.type = :type)
          AND (:societe IS NULL OR i.societe = :societe)
          AND i.statut = 'ECHEC TERMINE'
          AND i.semaine IN :semaines
        GROUP BY i.semaine, i.motifEchec, i.echecNiveau1, i.echecNiveau2
    """)
    List<FailureCodeProjection> getFailureCodes(
            @Param("batchId") Long batchId,
            @Param("region") String region,
            @Param("type") String type,
            @Param("societe") String societe,
            @Param("semaines") List<Integer> semaines
    );

    interface StockRowProjection {
        String getNumInter();
        String getType();
        String getRegion();
        String getStatut();
        String getSociete();
        String getTechnicien();
        LocalDate getDateRdv();
        String getCommentaire();
    }

    interface StockHistoryProjection {
        Long getBatchId();
        String getType();
        LocalDate getDateRdv();
        Long getTotal();
    }

    @Query("""
        SELECT i.numInter AS numInter, i.type AS type, i.region AS region, i.statut AS statut,
               i.societe AS societe, i.technicien AS technicien, i.dateRdv AS dateRdv,
               i.commentaire AS commentaire
        FROM Intervention i
        WHERE i.batch.id = :batchId
          AND (:region IS NULL OR i.region = :region)
          AND (:type IS NULL OR i.type = :type)
        """)
    List<StockRowProjection> findStockRows(
            @Param("batchId") Long batchId,
            @Param("region") String region,
            @Param("type") String type
    );

    @Query("""
        SELECT i.batch.id AS batchId, i.type AS type, i.dateRdv AS dateRdv, COUNT(i) AS total
        FROM Intervention i
        WHERE i.batch.id IN :batchIds
          AND (:region IS NULL OR i.region = :region)
          AND (:type IS NULL OR i.type = :type)
          AND (:societe IS NULL OR i.societe = :societe)
        GROUP BY i.batch.id, i.type, i.dateRdv
        """)
    List<StockHistoryProjection> getStockHistory(
            @Param("batchIds") List<Long> batchIds,
            @Param("region") String region,
            @Param("type") String type,
            @Param("societe") String societe
    );

    @Modifying
    @Query("DELETE FROM Intervention i WHERE i.batch.id = :batchId")
    void deleteByBatchId(@Param("batchId") Long batchId);
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/repository/StockSituationRepository.java
```java
@Repository
public interface StockSituationRepository extends JpaRepository<StockSituation, String> {
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/service/DashboardService.java · signatures only
```java
@Service
@RequiredArgsConstructor
public class DashboardService {

    private final ImportBatchRepository importBatchRepository;
    private final InterventionRepository interventionRepository;

    @Transactional(readOnly = true)
    public DashboardResponseDto getDashboardStats(Long batchId, String region, String type) { … }

    private ImportBatch resolveBatch(Long batchId) { … }

    private String normalizeFilter(String value) { … }

    private double round1(double value) { … }

    private DashboardResponseDto emptyDashboard(String region, String type) { … }
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/service/ExcelParserService.java · signatures only
```java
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

    private static final Pattern SHEET_DATE_DMY = Pattern.compile("(\\d{2})[-_./](\\d{2})[-_./](\\d{4})");
    private static final Pattern SHEET_DATE_YMD = Pattern.compile("(\\d{4})[-_./](\\d{2})[-_./](\\d{2})");

    @Transactional
    public ImportResponseDto importExcelFile(MultipartFile file) { … }

    @Transactional
    public ImportResponseDto importExcelFile(MultipartFile file, ImportKind kind) { … }

    @Transactional(readOnly = true)
    public List<ImportResponseDto> getAllBatches(ImportKind kind) { … }

    @Transactional
    public void deleteBatch(Long batchId) { … }

    private void flushBatch(List<Object[]> batchArgs) { … }

    private void validateFile(MultipartFile file) { … }

    private void mapHeaders(Row headerRow, Map<String, Integer> colIndexMap) { … }

    private void validateRequiredColumns(Map<String, Integer> colIndexMap, ImportKind kind) { … }

    static LocalDate parseExportDate(String sheetName) { … }

    private static String joinName(String prenom, String nom) { … }

    private static String collapseSpaces(String value) { … }

    private String getStringCell(Row row, int colIdx) { … }

    private Integer getIntegerCell(Row row, int colIdx) { … }

    private LocalDate getDateCell(Row row, int colIdx) { … }

    private String normalizeUpper(String input) { … }

    private String truncate(String val, int maxLen) { … }
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/service/FailureAnalysisService.java · signatures only
```java
@Service
@RequiredArgsConstructor
public class FailureAnalysisService {

    public static final int DEFAULT_WEEKS = 2;
    private static final int MAX_WEEKS = 53;
    private static final int TOP_CODES = 9;

    private final ImportBatchRepository importBatchRepository;
    private final InterventionRepository interventionRepository;

    @Transactional(readOnly = true)
    public FailureAnalysisDto analyse(Long batchId, String region, String type, Integer weeks,
                                      List<Integer> semainesDemandees, String societe) { … }

    private ImportBatch resolveBatch(Long batchId) { … }

    private FailureAnalysisDto empty(String region, String type, String societe) { … }

    private static String cleanLibelle(String raw) { … }

    private static String mostFrequent(Map<String, Long> counts) { … }

    private static String normalizeFilter(String value) { … }

    private static List<Long> toList(long[] values) { … }

    private static long sum(long[] values) { … }

    private static long nz(Long value) { … }

    private static double pct(long part, long total) { … }

    private static double round1(double value) { … }
}
```

### coprod-backend/src/main/java/com/kyntus/coprod_backend/service/StockService.java · signatures only
```java
@Service
@RequiredArgsConstructor
public class StockService {

    private static final int MAX_DOSSIERS = 500;
    private static final int MAX_HISTORY = 26;
    private static final String STATUT_INCONNU = "NON RENSEIGNÉ";
    private static final List<StockTranche> TRANCHES_DATEES = List.of(
            StockTranche.LT5, StockTranche.GT5, StockTranche.GT15, StockTranche.GT30, StockTranche.GT60);

    private final ImportBatchRepository importBatchRepository;
    private final InterventionRepository interventionRepository;
    private final StockSituationRepository situationRepository;

    @Transactional(readOnly = true)
    public StockAnalysisDto analyse(Long batchId, String regionParam, String typeParam,
                                    String societeParam, LocalDate dateRefParam) { … }

    @Transactional
    public StockSituationDto saveSituation(String numInterParam, String situationParam) { … }

    private List<StockSnapshotDto> buildHistory(ImportBatch current, LocalDate currentRef,
                                                String region, String type, String societe) { … }

    private ImportBatch resolveBatch(Long batchId) { … }

    private static LocalDate defaultReference(ImportBatch b) { … }

    private static StockTrancheDto toTrancheDto(StockTranche t, long[] c, long total) { … }

    private static int activityIndex(String type) { … }

    private static long sumOf(long[] c) { … }

    private static double pct(long part, long total) { … }

    private static double round1(double v) { … }

    private static String normalizeFilter(String value) { … }

    private StockAnalysisDto empty(String region, String type, String societe) { … }
}
```

### coprod-backend/src/main/resources/application.properties
```properties
server.port=7269
spring.application.name=coprod-backend

server.compression.enabled=true
server.compression.mime-types=application/json,application/xml,text/html,text/plain
server.compression.min-response-size=1024

spring.datasource.url=jdbc:postgresql://localhost:5432/coprod_db?reWriteBatchedInserts=true
spring.datasource.username=postgres
spring.datasource.password=***
spring.datasource.driver-class-name=org.postgresql.Driver

spring.datasource.hikari.maximum-pool-size=15
spring.datasource.hikari.minimum-idle=5
spring.datasource.hikari.idle-timeout=300000
spring.datasource.hikari.connection-timeout=30000

spring.jpa.hibernate.ddl-auto=update
spring.jpa.open-in-view=false
spring.jpa.show-sql=false
spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.PostgreSQLDialect
spring.jpa.properties.hibernate.jdbc.batch_size=1000
spring.jpa.properties.hibernate.order_inserts=true
spring.jpa.properties.hibernate.order_updates=true

spring.servlet.multipart.enabled=true
spring.servlet.multipart.max-file-size=100MB
spring.servlet.multipart.max-request-size=100MB
spring.servlet.multipart.file-size-threshold=5MB

app.cors.allowed-origins=http://localhost:1882
```

### coprod-frontend/README.md
````md
This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
````

### coprod-frontend/eslint.config.mjs
```js
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
```

### coprod-frontend/next.config.ts
```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
};

export default nextConfig;
```

### coprod-frontend/app/layout.tsx
```tsx
import type { Metadata } from "next";
import {
  JetBrains_Mono,
  Plus_Jakarta_Sans,
  Space_Grotesk,
} from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "COPROD 2080 — Telemetry RACC & SAV | ATS Kyntus",
  description:
    "Interface futuriste de pilotage temps réel des indicateurs RACC et SAV — Réunion & Mayotte",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`${jakarta.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
```

### coprod-frontend/app/page.tsx
```tsx
import { redirect } from "next/navigation";

export default function HomePage() {
  redirect("/dashboard");
}
```

### coprod-frontend/app/dashboard/components/tables/WeeklyStatsTable.tsx · signatures only
```tsx
"use client";

import { useMemo, useRef, useState } from "react";
import { ArrowUpDown, Search, Star, Table2 } from "lucide-react";
import { TypeFilter, WeeklyStatDto } from "@/types/coprod";
import SlideUp from "../ui/animations/SlideUp";
import CaptureButton from "../ui/capture/CaptureButton";
import { captureFileName } from "../ui/capture/saveImage";
import styles from "./WeeklyStatsTable.module.css";

interface WeeklyStatsTableProps {
  data: WeeklyStatDto[];
  semaineMax: number | null;
  type: TypeFilter;
}

type SortField = "semaine" | "volumeTotal" | "volumeOk" | "taux";

export default function WeeklyStatsTable({
  data,
  semaineMax,
  type,
}: WeeklyStatsTableProps) { … }
```

### coprod-frontend/app/dashboard/components/ui/capture/CaptureButton.tsx · signatures only
```tsx
"use client";

import { RefObject, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, Check, Copy, Loader2, TriangleAlert } from "lucide-react";
import { CaptureOptions, captureElement, flashElement } from "./captureElement";
import { canCopyImage, saveImageBlob } from "./saveImage";
import styles from "./CaptureButton.module.css";

type Status = "idle" | "busy" | "done" | "copied" | "error";

interface CaptureButtonProps {
  targetRef: RefObject<HTMLElement | null>;
  fileName: string;
  tone?: "dark" | "light";
  label?: string;
  prepareClone?: CaptureOptions["prepareClone"];
}

export default function CaptureButton({
  targetRef,
  fileName,
  tone = "light",
  label,
  prepareClone,
}: CaptureButtonProps) { … }
```

### coprod-frontend/app/dashboard/components/ui/capture/captureElement.ts · signatures only
```ts
import { toBlob } from "html-to-image";

export interface CaptureOptions {
  prepareClone?: (clone: HTMLElement) => void;
}

export async function captureElement(node: HTMLElement, options: CaptureOptions = {}): Promise<Blob> { … }

export function flashElement(node: HTMLElement) { … }
```

### coprod-frontend/app/dashboard/components/ui/capture/saveImage.ts · signatures only
```ts
export type SaveImageStatus = "saved" | "downloaded" | "cancelled";

interface SaveFilePickerHandle {
  createWritable: () => Promise<{
    write: (data: Blob) => Promise<void>;
    close: () => Promise<void>;
  }>;
}

interface WindowWithSavePicker {
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    types?: Array<{ description: string; accept: Record<string, string[]> }>;
  }) => Promise<SaveFilePickerHandle>;
}

export async function saveImageBlob(blob: Blob, suggestedName: string): Promise<SaveImageStatus> { … }

export const canCopyImage = () =>
  typeof window !== "undefined" &&
  window.isSecureContext &&
  typeof ClipboardItem !== "undefined" &&
  typeof navigator.clipboard?.write === "function";

export const captureFileName = (...parts: Array<string | number | null | undefined>) => { … };
```

### coprod-frontend/services/api.ts · signatures only
```ts
import {
  ApiErrorResponse,
  DashboardResponseDto,
  FailureAnalysisDto,
  ImportKind,
  ImportResponseDto,
  RegionFilter,
  StockAnalysisDto,
  StockRegionFilter,
  StockSituationDto,
  TypeFilter,
} from "@/types/coprod";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:7269/api";

async function parseResponse<T>(response: Response): Promise<T> { … }

export async function uploadExcelFile(
  file: File,
  kind: ImportKind = "ACTIVITE"
): Promise<ImportResponseDto> { … }

export async function getImportBatches(
  kind: ImportKind = "ACTIVITE"
): Promise<ImportResponseDto[]> { … }

export async function deleteImportBatch(batchId: number): Promise<{ … }> {
  const response = await fetch(`${API_BASE_URL}/imports/${batchId}`, {
    method: "DELETE",
  });

  return parseResponse<{ message: string }>(response);
}

export async function getDashboardStats(params: {
  batchId?: number | null;
  region: RegionFilter;
  type?: TypeFilter;
}): Promise<DashboardResponseDto> { … }
export async function getFailureAnalysis(params: {
  batchId?: number | null;
  region: RegionFilter;
  type?: TypeFilter;
  weeks?: number;
  semaines?: number[];
  societe?: string | null;
}): Promise<FailureAnalysisDto> { … }

export async function getStockAnalysis(params: {
  batchId?: number | null;
  region: StockRegionFilter;
  type: TypeFilter;
  societe?: string | null;
  dateRef?: string | null;
}): Promise<StockAnalysisDto> { … }

export async function saveStockSituation(
  numInter: string,
  situation: string
): Promise<StockSituationDto> { … }
```

### coprod-frontend/types/coprod.ts
```ts
export type RegionFilter = "REUNION" | "MAYOTTE";
export type TypeFilter = "RACC" | "SAV" | "ALL";
export type StockRegionFilter = RegionFilter | "ALL";

export type ImportKind = "ACTIVITE" | "STOCK_NON_CLOS";

export interface ImportResponseDto {
  batchId: number;
  fileName: string;
  totalRowsInserted: number;
  processingTimeMs: number;
  uploadedAt: string;
  kind?: ImportKind;
  exportDate?: string | null;
  message: string;
}

export interface KpiSummaryDto {
  volumeTotal: number;
  volumeOk: number;
  tauxMoyen: number;
  volumeMoyenSemaine: number;
  volumeMax: number;
  semaineMax: number | null;
  maxSemaine: number | null;
}

export interface WeeklyStatDto {
  semaine: number;
  label: string;
  volumeTotal: number;
  volumeOk: number;
  taux: number;
}

export interface DashboardResponseDto {
  batchId: number | null;
  fileName: string | null;
  uploadedAt: string | null;
  region: string;
  type: string;
  kpis: KpiSummaryDto;
  weeklyEvolution: WeeklyStatDto[];
}

export interface ApiErrorResponse {
  timestamp?: string;
  status?: number;
  error?: string;
  message?: string;
}

export interface WeeklyFailureDto {
  semaine: number;
  label: string;
  interventions: number;
  echecs: number;
  tauxEchec: number;
}

export interface PorteurStatDto {
  porteur: string;
  label: string;
  codes: string[];
  total: number;
  part: number;
}

export interface FailureCodeStatDto {
  code: string;
  label: string;
  libelle: string | null;
  porteur: string | null;
  parSemaine: number[];
  total: number;
  part: number;
  autres: boolean;
  codesInclus: string[];
}

export interface FailureAnalysisDto {
  batchId: number | null;
  fileName: string | null;
  uploadedAt: string | null;
  region: string;
  type: string;
  societe: string | null;
  semaines: number[];
  semainesDisponibles: number[];
  societesDisponibles: string[];
  weekly: WeeklyFailureDto[];
  totalInterventions: number;
  totalEchecs: number;
  tauxGlobal: number;
  deltaPoints: number | null;
  porteurs: PorteurStatDto[];
  topCodes: FailureCodeStatDto[];
  detailCodes: FailureCodeStatDto[];
}

export type StockTrancheCode = "LT5" | "GT5" | "GT15" | "GT30" | "GT60" | "SANS_DATE";

export interface StockTrancheDto {
  code: StockTrancheCode;
  label: string;
  minJours: number | null;
  maxJours: number | null;
  racc: number;
  sav: number;
  autres: number;
  total: number;
  part: number;
}

export interface StockStatutDto {
  statut: string;
  total: number;
  part: number;
}

export interface StockDossierDto {
  numInter: string | null;
  type: string | null;
  region: string | null;
  statut: string | null;
  societe: string | null;
  technicien: string | null;
  dateRdv: string | null;
  anciennete: number | null;
  tranche: StockTrancheCode;
  commentaire: string | null;
  situation: string | null;
  situationMaj: string | null;
}

export interface StockSnapshotDto {
  batchId: number;
  fileName: string;
  dateReference: string;
  semaine: number;
  label: string;
  total: number;
  racc: number;
  sav: number;
  sup15: number;
  sup30: number;
  courant: boolean;
}

export interface StockSituationDto {
  numInter: string;
  situation: string | null;
  updatedAt: string | null;
}

export interface StockAnalysisDto {
  batchId: number | null;
  fileName: string | null;
  uploadedAt: string | null;
  exportDate: string | null;
  dateReference: string | null;
  dateReferenceDefaut: string | null;
  region: string;
  type: string;
  societe: string | null;
  societesDisponibles: string[];
  totalStock: number;
  totalRacc: number;
  totalSav: number;
  totalAutres: number;
  partRacc: number;
  partSav: number;
  ancienneteSup15: number;
  partSup15: number;
  ancienneteSup30: number;
  partSup30: number;
  sansDate: number;
  premieresTranches: number;
  partPremieresTranches: number;
  ancienneteMoyenne: number | null;
  tranches: StockTrancheDto[];
  statuts: StockStatutDto[];
  dossiers: StockDossierDto[];
  historique: StockSnapshotDto[];
  backlogMoyen: number | null;
  deltaPrecedent: number | null;
}
```
## Not included
- omitted (budget): 57 files — see `[omitted]` in Structure
