package com.kyntus.coprod_backend.repository;

import com.kyntus.coprod_backend.entity.Intervention;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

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

    /* ===== Stock non clos ===== */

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