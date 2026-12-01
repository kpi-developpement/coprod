package com.kyntus.coprod_backend.repository;

import com.kyntus.coprod_backend.entity.Intervention;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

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

    @Modifying
    @Query("DELETE FROM Intervention i WHERE i.batch.id = :batchId")
    void deleteByBatchId(@Param("batchId") Long batchId);
}