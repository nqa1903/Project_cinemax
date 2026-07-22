package com.cinema.booking.repository;

import com.cinema.booking.entity.Booking;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Set;

@Repository
public interface BookingRepository extends JpaRepository<Booking, Long> {

    List<Booking> findByUserId(Long userId);

    List<Booking> findByUserIdOrderByBookingTimeDesc(Long userId);

    /**
     * Checks if ANY of the given seatIds are already booked (non-cancelled) for the given showtime.
     * Used to prevent double-booking (race condition safe when combined with @Transactional).
     */
    @Query("SELECT COUNT(bt) > 0 FROM BookingTicket bt " +
           "WHERE bt.booking.showtime.id = :showtimeId " +
           "AND bt.seat.id IN :seatIds " +
           "AND bt.booking.status <> 'CANCELLED'")
    boolean existsBookedSeatsForShowtime(@Param("showtimeId") Long showtimeId,
                                         @Param("seatIds") Set<Long> seatIds);
}

